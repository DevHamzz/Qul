import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Button } from '../Button';
import { NotReady } from '../NotReady';
import { ProgressBar } from '../ProgressBar';

describe('Button', () => {
  it('is announced as a button and fires onPress', () => {
    const onPress = jest.fn();
    render(<Button label="Save" onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', () => {
    const onPress = jest.fn();
    render(<Button label="Save" disabled onPress={onPress} />);
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('NotReady', () => {
  it('says plainly what is missing instead of showing placeholder content', () => {
    render(<NotReady feature="Tafsir" needs="a licensed dataset" />);
    expect(screen.getByText('Not yet available')).toBeTruthy();
    expect(screen.getByText('Tafsir')).toBeTruthy();
    expect(screen.getByText('Waiting on: a licensed dataset')).toBeTruthy();
  });
});

describe('ProgressBar', () => {
  it('clamps its value and exposes a percentage to screen readers', () => {
    render(<ProgressBar value={1.7} />);
    expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(100);
  });
});
