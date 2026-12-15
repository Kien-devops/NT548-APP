import { useCallback, useEffect, useState } from 'react';
import { resources } from '../features/resources/resourceApi';

export function useResources(kinds) {
  const [data, setData] = useState({ users: [], products: [], orders: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const refresh = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const results = await Promise.all(kinds.map(kind => resources[kind].list()));
      if (!results.every(Array.isArray)) throw new Error('Dữ liệu API không hợp lệ');
      setData(previous => ({ ...previous, ...Object.fromEntries(kinds.map((kind,i) => [kind,results[i]])) }));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [kinds]);
  useEffect(() => { refresh(); }, [refresh]);
  return { data, error, busy, refresh };
}
