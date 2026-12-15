export default function ResourceEditor({ config, item, error, busy, onSave, onCancel }) {
  return (
    <div className="overlay">
      <form className="panel editor" onSubmit={onSave}>
        <h2>{item ? 'Chỉnh sửa' : 'Thêm mới'} {config.title.toLowerCase()}</h2>
        {config.fields.map(([key, label, type]) => (
          <label key={key}>
            {label}
            {type === 'select' ? (
              <select name={key} defaultValue={item?.[key] || 'PENDING'}>
                {['PENDING','PROCESSING','COMPLETED','CANCELLED'].map(value => <option key={value}>{value}</option>)}
              </select>
            ) : (
              <input name={key} type={type} defaultValue={item?.[key] ?? ''}
                readOnly={Boolean(item) && key === config.id}
                min={type === 'number' ? (key === 'id' ? 1 : 0) : undefined}
                step={type === 'number' ? (key === 'id' ? 1 : 0.01) : undefined} required/>
            )}
          </label>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sectionhead">
          <button type="button" className="secondary" onClick={onCancel}>Hủy</button>
          <button disabled={busy}>Lưu</button>
        </div>
      </form>
    </div>
  );
}
