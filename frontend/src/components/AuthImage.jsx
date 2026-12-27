import { ImageOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

/** Complaint photos are private, so they are fetched with the login token instead of a public address. */
export default function AuthImage({ src, alt, className = '' }) {
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    let url;
    setState({});
    api.get(src, { responseType: 'blob', signal: controller.signal })
      .then((r) => { url = URL.createObjectURL(r.data); setState({ url }); })
      .catch(() => { if (!controller.signal.aborted) setState({ failed: true }); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [src]);
  if (state.failed) return <div className={`grid place-items-center gap-1 bg-page p-3 text-xs text-muted ${className}`}><ImageOff size={20} aria-hidden />Photo could not be loaded</div>;
  if (!state.url) return <div className={`animate-pulse bg-line ${className}`} role="status" aria-label="Loading photo" />;
  return <a href={state.url} target="_blank" rel="noreferrer" aria-label={`Open full size: ${alt}`} className="block"><img src={state.url} alt={alt} className={`object-cover ${className}`} /></a>;
}
