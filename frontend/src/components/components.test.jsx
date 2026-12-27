import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StatusTrack from './StatusTrack.jsx';
import { Field, Loadable } from './ui.jsx';
import VoiceInput from './VoiceInput.jsx';

afterEach(() => { cleanup(); delete window.SpeechRecognition; });

describe('StatusTrack', () => {
  const current = () => document.querySelector('[aria-current="step"]').textContent;
  it.each([['SUBMITTED', false, 'Reported'], ['IN_PROGRESS', false, 'Repair started'], ['REOPENED', false, 'Reported'], ['RESOLVED', false, 'Repaired'], ['RESOLVED', true, 'Confirmed']])('%s (confirmed: %s) is at "%s"', (status, confirmed, text) => { render(<StatusTrack status={status} confirmed={confirmed} />); expect(current()).toContain(text); });
});
it('Field connects label and error to the control', () => {
  render(<Field label="Title" error="Too short">{(p) => <input {...p} />}</Field>);
  const input = screen.getByLabelText('Title');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(input.getAttribute('aria-describedby')).textContent).toBe('Too short');
});
it('Loadable shows the error and a working retry', () => {
  const reload = vi.fn();
  render(<Loadable query={{ error: { message: 'Down' }, reload }}>{() => 'data'}</Loadable>);
  fireEvent.click(screen.getByText('Try again'));
  expect(reload).toHaveBeenCalled();
});
describe('VoiceInput', () => {
  it('explains when the browser has no speech recognition', () => { render(<VoiceInput onAccept={() => {}} />); expect(screen.getByRole('status').textContent).toMatch(/not available in this browser/); });
  it('uses the chosen language and passes on text only after it was checked', () => {
    let instance;
    window.SpeechRecognition = class { constructor() { instance = this; } start() {} abort() {} stop() { this.onend(); } };
    const accept = vi.fn();
    render(<VoiceInput onAccept={accept} />);
    fireEvent.change(screen.getByLabelText('Speak in'), { target: { value: 'mr-IN' } });
    fireEvent.click(screen.getByText('Start speaking'));
    expect(instance.lang).toBe('mr-IN');
    act(() => { const r = [{ transcript: 'रस्त्यावर खड्डा' }]; r.isFinal = true; instance.onresult({ resultIndex: 0, results: [r] }); instance.onend(); });
    expect(accept).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Check the text/), { target: { value: 'रस्त्यावर मोठा खड्डा' } });
    fireEvent.click(screen.getByText('Add to the description'));
    expect(accept).toHaveBeenCalledWith('रस्त्यावर मोठा खड्डा');
  });
});
