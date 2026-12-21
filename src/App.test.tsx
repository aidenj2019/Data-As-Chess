// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App';

afterEach(cleanup);

describe('App', () => {
  it('encodes the default message A as 1. e4 Nh6 and confirms the round trip', () => {
    render(<App />);
    const pgn = screen.getByLabelText('PGN') as HTMLTextAreaElement;
    expect(pgn.value).toContain('1. e4 Nh6 *');
    expect(screen.getByTestId('roundtrip').textContent).toContain('OK');
    expect(screen.getByTestId('stats').textContent).toContain('8 bits');
  });

  it('updates the PGN when the message changes', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'hello world!' } });
    const pgn = screen.getByLabelText('PGN') as HTMLTextAreaElement;
    expect(pgn.value).not.toContain('hello');
    expect(screen.getByTestId('stats').textContent).toContain('96 bits');
    expect(screen.getByTestId('roundtrip').textContent).toContain('OK');
  });

  it('steps through the moves and shows bits, legal move count and mapping', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Step forward'));
    expect(screen.getByTestId('legal-count').textContent).toBe('20');
    expect(screen.getByTestId('k').textContent).toContain('4');
    expect(screen.getByTestId('m').textContent).toBe('16');
    expect(screen.getByTestId('move-bits').textContent).toBe('0100');
    expect(document.querySelector('tr.chosen')?.textContent).toContain('e4');

    fireEvent.click(screen.getByLabelText('Step forward'));
    expect(screen.getByTestId('move-bits').textContent).toBe('0001');
    expect(document.querySelector('tr.chosen')?.textContent).toContain('Nh6');

    fireEvent.click(screen.getByLabelText('Step back'));
    expect(screen.getByTestId('move-bits').textContent).toBe('0100');
  });

  it('decodes pasted PGN on the Decode tab and reports errors', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Decode' }));
    const input = screen.getByLabelText('PGN') as HTMLTextAreaElement;

    fireEvent.change(input, { target: { value: '1. e4 Nh6' } });
    expect(screen.getByTestId('decoded-text').textContent).toBe('A');

    fireEvent.change(input, { target: { value: '1. e5' } });
    expect(screen.getByTestId('decode-error').textContent).toMatch(/illegal/i);
  });

  it('hands the generated PGN over to the Decode tab', () => {
    render(<App />);
    fireEvent.click(screen.getByText('Open in Decode →'));
    expect((screen.getByLabelText('PGN') as HTMLTextAreaElement).value).toContain('1. e4 Nh6');
    expect(screen.getByTestId('decoded-text').textContent).toBe('A');
  });
});
