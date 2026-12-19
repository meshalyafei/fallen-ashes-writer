import { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { useT } from './i18n';
import { editorFlushers } from './persist';

export default function RichEditor({ value, onChange, placeholder, docKey }: { value: string; onChange: (html: string) => void; placeholder: string; docKey: string }) {
  const t = useT();
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const timer = useRef<number | undefined>(undefined);
  const lastSent = useRef(value || '');
  const send = (html: string) => {
    const v = html === '<p></p>' ? '' : html;
    if (v === lastSent.current) return;
    lastSent.current = v;
    changeRef.current(v);
  };
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, codeBlock: false, code: false, link: false, underline: false } as any),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    shouldRerenderOnTransaction: true,
    immediatelyRender: true,
    editorProps: { attributes: { class: 'prose', dir: 'rtl', spellcheck: 'true' } },
    onUpdate: ({ editor }) => {
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { if (!editor.isDestroyed) send(editor.getHTML()); }, 200);
    },
  }, [docKey]);
  // flush on unmount so nothing typed is lost
  useEffect(() => {
    const f = () => { if (editor && !editor.isDestroyed) { clearTimeout(timer.current); send(editor.getHTML()); } };
    editorFlushers.add(f);
    return () => { editorFlushers.delete(f); f(); };
  }, [editor]);

  if (!editor) return null;
  const B = ({ on, label, run, children }: any) => (
    <button type="button" className={`rt-btn ${on ? 'on' : ''}`} title={label} onMouseDown={(e) => { e.preventDefault(); run(); }}>{children}</button>
  );
  const c = () => editor.chain().focus();
  const words = editor.getText().trim().split(/\s+/).filter(Boolean).length;
  return (
    <div className="rich">
      <div className="rt-bar">
        <B on={editor.isActive('bold')} label={t('bold')} run={() => c().toggleBold().run()}><b>B</b></B>
        <B on={editor.isActive('italic')} label={t('italic')} run={() => c().toggleItalic().run()}><i>I</i></B>
        <span className="rt-sep" />
        <B on={editor.isActive('heading', { level: 1 })} label={t('h1')} run={() => c().toggleHeading({ level: 1 }).run()}>H1</B>
        <B on={editor.isActive('heading', { level: 2 })} label={t('h2')} run={() => c().toggleHeading({ level: 2 }).run()}>H2</B>
        <B on={editor.isActive('heading', { level: 3 })} label={t('h3')} run={() => c().toggleHeading({ level: 3 }).run()}>H3</B>
        <B on={editor.isActive('paragraph')} label={t('paragraph')} run={() => c().setParagraph().run()}>¶</B>
        <span className="rt-count">{words} {t('words')}</span>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
