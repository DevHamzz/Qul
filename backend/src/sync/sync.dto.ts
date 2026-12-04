import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';

/** Client-generated id: new rows use UUIDv4; older installs used a shorter base36 id. */
const ID = /^[A-Za-z0-9-]{8,64}$/;
const arr = () => [IsArray(), ArrayMaxSize(500), ValidateNested({ each: true })];
const apply = (decs: PropertyDecorator[]) => (t: object, k: string | symbol) => decs.forEach((d) => d(t, k));

export class SyncBookmarkDto {
  @Matches(ID) id!: string;
  @IsInt() @Min(1) @Max(114) surahId!: number;
  @IsInt() @Min(1) @Max(286) ayahNumber!: number;
  @IsOptional() @Matches(ID) collectionId?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) note?: string | null;
  /** Client clock, epoch ms. Used only to order edits from different devices. */
  @IsInt() @Min(0) updatedAt!: number;
  @IsOptional() @IsInt() @Min(0) deletedAt?: number | null;
}

export class SyncCollectionDto {
  @Matches(ID) id!: string;
  @IsString() @MaxLength(80) name!: string;
  @IsOptional() @IsString() @MaxLength(16) color?: string | null;
  @IsInt() @Min(0) updatedAt!: number;
  @IsOptional() @IsInt() @Min(0) deletedAt?: number | null;
}

export class SyncReadingSessionDto {
  @Matches(ID) id!: string;
  @IsInt() @Min(0) startedAt!: number;
  @IsInt() @Min(0) @Max(86_400) seconds!: number;
  @IsInt() @Min(0) @Max(6236) versesRead!: number;
}

export class SyncListeningSessionDto {
  @Matches(ID) id!: string;
  @IsInt() @Min(0) startedAt!: number;
  @IsInt() @Min(0) @Max(86_400) seconds!: number;
  @IsInt() @Min(1) @Max(114) surahId!: number;
  @IsOptional() @IsInt() reciterId?: number | null;
}

export class SyncNoteDto {
  @Matches(ID) id!: string;
  @IsInt() @Min(1) @Max(114) surahId!: number;
  @IsInt() @Min(1) @Max(286) ayahNumber!: number;
  @IsString() @MaxLength(5000) body!: string;
  @IsInt() @Min(0) updatedAt!: number;
  @IsOptional() @IsInt() @Min(0) deletedAt?: number | null;
}

export class SyncVocabDto {
  @IsString() @Matches(/^\d{1,3}:\d{1,3}:\d{1,3}$/) wordKey!: string;
  @IsInt() @Min(0) @Max(20) box!: number;
  @IsInt() @Min(0) nextReviewAt!: number;
  @IsInt() @Min(0) updatedAt!: number;
}

export class SyncMemorisationDto {
  @IsInt() @Min(1) @Max(114) surahId!: number;
  @IsInt() @Min(1) @Max(286) ayahNumber!: number;
  @IsIn(['learning', 'reviewing', 'memorised']) status!: string; // only what the user declared
  @IsInt() @Min(0) @Max(20) box!: number;
  @IsOptional() @IsInt() @Min(0) nextReviewAt?: number | null;
  @IsInt() @Min(0) updatedAt!: number;
}

export class SyncPushDto {
  @apply(arr()) @Type(() => SyncCollectionDto) collections!: SyncCollectionDto[];
  @apply(arr()) @Type(() => SyncBookmarkDto) bookmarks!: SyncBookmarkDto[];
  @IsOptional() @apply(arr()) @Type(() => SyncReadingSessionDto) readingSessions?: SyncReadingSessionDto[];
  @IsOptional() @apply(arr()) @Type(() => SyncListeningSessionDto) listeningSessions?: SyncListeningSessionDto[];
  @IsOptional() @apply(arr()) @Type(() => SyncNoteDto) notes?: SyncNoteDto[];
  @IsOptional() @apply(arr()) @Type(() => SyncVocabDto) vocab?: SyncVocabDto[];
  @IsOptional() @apply(arr()) @Type(() => SyncMemorisationDto) memorisation?: SyncMemorisationDto[];
}
