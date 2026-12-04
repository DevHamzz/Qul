import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SyncPushDto } from './sync.dto';

const ms = (d: Date | null) => (d ? d.getTime() : null);

/**
 * Last-write-wins sync for bookmarks, collections, notes, vocabulary and memorisation; append-only sync for sessions. Every query is scoped by userId, and a client-supplied
 * id that already belongs to another user is skipped, never overwritten.
 */
@Injectable()
export class SyncService {
  constructor(private prisma: PrismaService) {}

  async push(userId: string, dto: SyncPushDto) {
    const rejected: string[] = [];

    for (const c of dto.collections) {
      const existing = await this.prisma.bookmarkCollection.findUnique({ where: { id: c.id } });
      if (existing && existing.userId !== userId) { rejected.push(c.id); continue; }
      if (existing && existing.clientUpdatedAt.getTime() >= c.updatedAt) continue; // server copy is newer
      const data = { name: c.name, color: c.color ?? null, clientUpdatedAt: new Date(c.updatedAt), deletedAt: c.deletedAt ? new Date(c.deletedAt) : null };
      await this.prisma.bookmarkCollection.upsert({ where: { id: c.id }, create: { id: c.id, userId, ...data }, update: data });
    }

    for (const b of dto.bookmarks) {
      const existing = await this.prisma.bookmark.findUnique({ where: { id: b.id } });
      if (existing && existing.userId !== userId) { rejected.push(b.id); continue; }
      if (existing && existing.clientUpdatedAt.getTime() >= b.updatedAt) continue;
      let collectionId = b.collectionId ?? null;
      if (collectionId) {
        const col = await this.prisma.bookmarkCollection.findFirst({ where: { id: collectionId, userId } });
        if (!col) collectionId = null; // never link to someone else's (or a missing) collection
      }
      const data = { surahId: b.surahId, ayahNumber: b.ayahNumber, collectionId, note: b.note ?? null, clientUpdatedAt: new Date(b.updatedAt), deletedAt: b.deletedAt ? new Date(b.deletedAt) : null };
      try {
        await this.prisma.bookmark.upsert({ where: { id: b.id }, create: { id: b.id, userId, ...data }, update: data });
      } catch {
        rejected.push(b.id); // e.g. same verse already bookmarked from another device under a different id
      }
    }

    // Sessions are append-only: first write wins, an id owned by someone else is rejected.
    for (const r of dto.readingSessions ?? []) {
      const ex = await this.prisma.readingSession.findUnique({ where: { id: r.id } });
      if (ex) { if (ex.userId !== userId) rejected.push(r.id); continue; }
      await this.prisma.readingSession.create({ data: { id: r.id, userId, startedAt: new Date(r.startedAt), seconds: r.seconds, versesRead: r.versesRead } }).catch(() => rejected.push(r.id));
    }
    for (const r of dto.listeningSessions ?? []) {
      const ex = await this.prisma.listeningSession.findUnique({ where: { id: r.id } });
      if (ex) { if (ex.userId !== userId) rejected.push(r.id); continue; }
      await this.prisma.listeningSession.create({ data: { id: r.id, userId, startedAt: new Date(r.startedAt), seconds: r.seconds, surahId: r.surahId, reciterId: r.reciterId ?? null } }).catch(() => rejected.push(r.id));
    }
    for (const n of dto.notes ?? []) {
      const ex = await this.prisma.personalNote.findUnique({ where: { id: n.id } });
      if (ex && ex.userId !== userId) { rejected.push(n.id); continue; }
      if (ex && ex.clientUpdatedAt.getTime() >= n.updatedAt) continue;
      const data = { surahId: n.surahId, ayahNumber: n.ayahNumber, body: n.body, clientUpdatedAt: new Date(n.updatedAt), deletedAt: n.deletedAt ? new Date(n.deletedAt) : null };
      await this.prisma.personalNote.upsert({ where: { id: n.id }, create: { id: n.id, userId, ...data }, update: data });
    }
    for (const v of dto.vocab ?? []) {
      const key = { userId_wordKey: { userId, wordKey: v.wordKey } };
      const ex = await this.prisma.vocabularyProgress.findUnique({ where: key });
      if (ex && ex.clientUpdatedAt.getTime() >= v.updatedAt) continue;
      const data = { box: v.box, nextReviewAt: new Date(v.nextReviewAt), clientUpdatedAt: new Date(v.updatedAt) };
      await this.prisma.vocabularyProgress.upsert({ where: key, create: { userId, wordKey: v.wordKey, ...data }, update: data });
    }
    for (const m of dto.memorisation ?? []) {
      const key = { userId_surahId_ayahNumber: { userId, surahId: m.surahId, ayahNumber: m.ayahNumber } };
      const ex = await this.prisma.memorisationProgress.findUnique({ where: key });
      if (ex && ex.clientUpdatedAt.getTime() >= m.updatedAt) continue;
      const data = { status: m.status, box: m.box, nextReviewAt: m.nextReviewAt ? new Date(m.nextReviewAt) : null, clientUpdatedAt: new Date(m.updatedAt) };
      await this.prisma.memorisationProgress.upsert({ where: key, create: { userId, surahId: m.surahId, ayahNumber: m.ayahNumber, ...data }, update: data });
    }
    return { rejected, serverTime: Date.now() };
  }

  /** Everything changed on the server since `since` (epoch ms, 0 for a first sync), tombstones included. */
  async pull(userId: string, since: number) {
    const after = new Date(since);
    const [collections, bookmarks, reading, listening, notes, vocab, mem] = await Promise.all([
      this.prisma.bookmarkCollection.findMany({ where: { userId, updatedAt: { gt: after } } }),
      this.prisma.bookmark.findMany({ where: { userId, updatedAt: { gt: after } } }),
      this.prisma.readingSession.findMany({ where: { userId, createdAt: { gt: after } } }),
      this.prisma.listeningSession.findMany({ where: { userId, createdAt: { gt: after } } }),
      this.prisma.personalNote.findMany({ where: { userId, updatedAt: { gt: after } } }),
      this.prisma.vocabularyProgress.findMany({ where: { userId, updatedAt: { gt: after } } }),
      this.prisma.memorisationProgress.findMany({ where: { userId, updatedAt: { gt: after } } }),
    ]);
    return {
      serverTime: Date.now(),
      collections: collections.map((c) => ({ id: c.id, name: c.name, color: c.color, updatedAt: c.clientUpdatedAt.getTime(), deletedAt: ms(c.deletedAt) })),
      bookmarks: bookmarks.map((b) => ({ id: b.id, surahId: b.surahId, ayahNumber: b.ayahNumber, collectionId: b.collectionId, note: b.note, updatedAt: b.clientUpdatedAt.getTime(), deletedAt: ms(b.deletedAt) })),
      readingSessions: reading.map((r) => ({ id: r.id, startedAt: r.startedAt.getTime(), seconds: r.seconds, versesRead: r.versesRead })),
      listeningSessions: listening.map((r) => ({ id: r.id, startedAt: r.startedAt.getTime(), seconds: r.seconds, surahId: r.surahId, reciterId: r.reciterId })),
      notes: notes.map((n) => ({ id: n.id, surahId: n.surahId, ayahNumber: n.ayahNumber, body: n.body, updatedAt: n.clientUpdatedAt.getTime(), deletedAt: ms(n.deletedAt) })),
      vocab: vocab.map((v) => ({ wordKey: v.wordKey, box: v.box, nextReviewAt: ms(v.nextReviewAt) ?? 0, updatedAt: v.clientUpdatedAt.getTime() })),
      memorisation: mem.map((m) => ({ surahId: m.surahId, ayahNumber: m.ayahNumber, status: m.status, box: m.box, nextReviewAt: ms(m.nextReviewAt), updatedAt: m.clientUpdatedAt.getTime() })),
    };
  }
}
