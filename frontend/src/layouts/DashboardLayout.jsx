import Navbar from '../components/Navbar';
export default function DashboardLayout({ title, children }) {
  return <><Navbar/><main className="dashboard"><h1>{title}</h1>
    <p className="muted">Microservices · ReactJS · NT548</p>{children}</main></>;
}
