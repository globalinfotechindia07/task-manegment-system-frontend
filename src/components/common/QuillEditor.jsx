import { useEffect, useRef } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';

const TOOLBAR_OPTIONS = [
  [{ header: [1, 2, 3, false] }],
  ['bold', 'italic', 'underline', 'strike'],
  [{ color: [] }, { background: [] }],
  [{ list: 'ordered' }, { list: 'bullet' }],
  [{ align: [] }],
  ['blockquote', 'link'],
  ['clean'],
];

const QuillEditor = ({ value = '', onChange, placeholder = 'Compose your offer letter body...', minHeight = 240 }) => {
  const containerRef = useRef(null);
  const quillRef = useRef(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    container.innerHTML = '';
    const editorEl = document.createElement('div');
    container.appendChild(editorEl);

    const quill = new Quill(editorEl, {
      theme: 'snow',
      placeholder,
      modules: {
        toolbar: TOOLBAR_OPTIONS,
      },
    });

    if (value) {
      quill.clipboard.dangerouslyPasteHTML(value);
    }

    const handleTextChange = () => {
      const html = quill.root.innerHTML;
      const cleanHtml = html === '<p><br></p>' ? '' : html;
      onChangeRef.current?.(cleanHtml);
    };

    quill.on('text-change', handleTextChange);
    quillRef.current = quill;

    return () => {
      quill.off('text-change', handleTextChange);
      quillRef.current = null;
      container.innerHTML = '';
    };
  }, []);

  // Sync external programmatic updates (e.g. template reset or loading edit item)
  useEffect(() => {
    const quill = quillRef.current;
    if (!quill) return;
    const currentHtml = quill.root.innerHTML === '<p><br></p>' ? '' : quill.root.innerHTML;
    const targetHtml = value || '';
    if (currentHtml !== targetHtml) {
      const selection = quill.getSelection();
      quill.clipboard.dangerouslyPasteHTML(targetHtml);
      if (selection) {
        try {
          quill.setSelection(selection.index, selection.length);
        } catch {
          // ignore out-of-bounds selection after paste
        }
      }
    }
  }, [value]);

  return (
    <div
      className="quill-offer-wrapper bg-white rounded-xl border border-slate-200 overflow-hidden [&_.ql-toolbar]:border-0 [&_.ql-toolbar]:border-b [&_.ql-toolbar]:border-slate-200 [&_.ql-toolbar]:bg-slate-50 [&_.ql-container]:border-0 [&_.ql-editor]:text-sm [&_.ql-editor]:leading-relaxed"
      style={{ '--ql-min-h': `${minHeight}px` }}
    >
      <div
        ref={containerRef}
        className="[&_.ql-editor]:min-h-[var(--ql-min-h)]"
      />
    </div>
  );
};

export default QuillEditor;
