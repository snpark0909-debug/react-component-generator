import { useEffect, useRef } from 'react';
import { stripCodeFences } from '../utils/stripCodeFences';

interface StreamingCardProps {
  prompt: string;
  code: string;
}

export function StreamingCard({ prompt, code }: StreamingCardProps) {
  const codeRef = useRef<HTMLPreElement>(null);
  const displayCode = stripCodeFences(code);

  useEffect(() => {
    const el = codeRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [displayCode]);

  return (
    <div className="component-card component-card--streaming" aria-busy="true">
      <div className="card-header">
        <div className="card-title-group">
          <span className="streaming-status">
            <i className="streaming-dot" aria-hidden="true" />
            생성 중...
          </span>
          <p className="card-prompt">{prompt}</p>
        </div>
      </div>
      <div className="card-tabs">
        <button className="tab" disabled>
          미리보기
        </button>
        <button className="tab tab--active">코드</button>
      </div>
      <div className="card-content">
        <div className="code-panel">
          <div className="panel-header">
            <h3>코드</h3>
          </div>
          <pre className="code-block" ref={codeRef}>
            <code>{displayCode || '응답을 기다리는 중...'}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
