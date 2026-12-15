import DashboardLayout from '../../../layouts/DashboardLayout';
import ResourceSection from '../../resources/components/ResourceSection';
import ResourceFeedback from '../../../components/ResourceFeedback';
import { useResources } from '../../../hooks/useResources';

const kinds = ['orders'];
export default function OrdersPage() {
  const {data,error,busy,refresh} = useResources(kinds);
  return <DashboardLayout title="Quản lý đơn hàng">
    <ResourceFeedback busy={busy} error={error} refresh={refresh}/>
    <ResourceSection kind="orders" items={data.orders} refresh={refresh}/>
  </DashboardLayout>;
}
