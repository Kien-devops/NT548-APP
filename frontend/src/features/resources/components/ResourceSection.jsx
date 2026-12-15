import { useState } from 'react';
import { resourceConfig } from '../resourceConfig';
import { resources } from '../resourceApi';
import ResourceTable from '../../../components/ResourceTable';
import ResourceEditor from '../../../components/ResourceEditor';

export default function ResourceSection({ kind, items, refresh }) {
  const config = resourceConfig[kind];
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const editable = kind !== 'users';
  function openEditor(item = null) {
    setError('');
    setEditor({ item });
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    for (const [key,,type] of config.fields) {
      if (type === 'number') values[key] = Number(values[key]);
    }
    try {
      if (editor.item) await resources[kind].update(editor.item[config.id], values);
      else await resources[kind].create(values);
      setEditor(null);
      await refresh();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function remove(item) {
    if (!window.confirm('Xóa mục này?')) return;
    setError('');
    try { await resources[kind].remove(item[config.id]); await refresh(); }
    catch (err) { setError(err.message); }
  }
  return (
    <section className="panel">
      <div className="sectionhead">
        <h2>{config.title}</h2>
        {editable && <button onClick={() => openEditor()}>+ Thêm</button>}
      </div>
      {error && !editor && <p className="error" role="alert">{error}</p>}
      <ResourceTable config={config} items={items} editable={editable} onEdit={openEditor} onRemove={remove}/>
      {editor && <ResourceEditor config={config} item={editor.item} error={error} busy={busy}
        onSave={save} onCancel={() => { setEditor(null); setError(''); }}/>}
    </section>
  );
}
