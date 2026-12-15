import DashboardLayout from '../../../layouts/DashboardLayout';
import ResourceSection from '../../resources/components/ResourceSection';
import ResourceFeedback from '../../../components/ResourceFeedback';
import { useResources } from '../../../hooks/useResources';

const kinds = ['products'];
export default function ProductsPage() {
  const {data,error,busy,refresh} = useResources(kinds);
  return <DashboardLayout title="Quản lý sản phẩm">
    <ResourceFeedback busy={busy} error={error} refresh={refresh}/>
    <ResourceSection kind="products" items={data.products} refresh={refresh}/>
  </DashboardLayout>;
}
