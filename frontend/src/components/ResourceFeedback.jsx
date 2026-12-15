export default function ResourceFeedback({busy,error,refresh}) {
  return <>{busy && <p>Đang tải...</p>}{error && <p className="error" role="alert">
    Lỗi API: {error} <button className="secondary" onClick={refresh}>Thử lại</button>
  </p>}</>;
}
