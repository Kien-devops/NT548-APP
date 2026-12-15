import DashboardLayout from '../../../layouts/DashboardLayout';
import ResourceSection from '../../resources/components/ResourceSection';
import ResourceFeedback from '../../../components/ResourceFeedback';
import { useResources } from '../../../hooks/useResources';
import { money } from '../../../utils/format';

const kinds = ['users','products','orders'];
export default function DashboardPage() {
  const {data,error,busy,refresh} = useResources(kinds);
  const metrics = [
    ['Tài khoản hiện tại',data.users.length], ['Sản phẩm',data.products.length],
    ['Đơn hàng',data.orders.length], ['Doanh thu',money(data.orders.reduce((sum,order) => sum+Number(order.total||0),0))]
  ];
  return <DashboardLayout title="Tổng quan cửa hàng">
    <div className="metrics">{metrics.map(([label,value]) => <div className="panel" key={label}><span>{label}</span><h2>{value}</h2></div>)}</div>
    <ResourceFeedback busy={busy} error={error} refresh={refresh}/>
    {kinds.map(kind => <ResourceSection key={kind} kind={kind} items={data[kind]} refresh={refresh}/>)}
  </DashboardLayout>;
}
