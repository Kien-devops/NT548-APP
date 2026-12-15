import { money } from '../utils/format';

export default function ResourceTable({config, items, editable, onEdit, onRemove}) {
  return (
    <div className="tablewrap">
      <table>
        <thead><tr>
          {config.fields.map(([key,label]) => <th key={key}>{label}</th>)}
          {editable && <th>Thao tác</th>}
        </tr></thead>
        <tbody>{items.map(row => (
          <tr key={row[config.id]}>
            {config.fields.map(([key]) => (
              <td key={key}>{['price','total'].includes(key) ? money(row[key]) : String(row[key] ?? '')}</td>
            ))}
            {editable && <td>
              <button className="secondary" onClick={() => onEdit(row)}>Sửa</button>{' '}
              <button className="danger" onClick={() => onRemove(row)}>Xóa</button>
            </td>}
          </tr>
        ))}</tbody>
      </table>
      {!items.length && <p>Chưa có dữ liệu.</p>}
    </div>
  );
}
