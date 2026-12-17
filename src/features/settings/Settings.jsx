import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Tabs } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthContext';
import { useLang } from '@/app/LangContext';
import Doctors from './Doctors';
import LoginHistory from './LoginHistory';
import MedicineTypes from './MedicineTypes';
import PaymentMethods from './PaymentMethods';
import ReportSettings from './ReportSettings';
import Roles from './Roles';
import SecuritySettings from './SecuritySettings';
import Shifts from './Shifts';
import StorageSettings from './StorageSettings';
import Users from './Users';

export default function Settings() {
  const { tr } = useLang();
  const { can } = useAuth();
  const { tab } = useParams();
  const navigate = useNavigate();
  const tabs = [
    can('users') && { value: 'users', label: tr('អ្នកប្រើប្រាស់', 'Users'), el: <Users /> },
    can('roles') && { value: 'roles', label: tr('តួនាទី និងសិទ្ធិ', 'Roles & permissions'), el: <Roles /> },
    can('medicineTypes') && { value: 'medicine-types', label: tr('ប្រភេទឱសថ', 'Medicine types'), el: <MedicineTypes /> },
    can('shifts') && { value: 'shifts', label: tr('វេនធ្វើការ', 'Shifts'), el: <Shifts /> },
    can('paymentMethods') && { value: 'payment-methods', label: tr('ការបង់ប្រាក់', 'Payment methods'), el: <PaymentMethods /> },
    can('doctors') && { value: 'doctors', label: tr('គ្រូពេទ្យ', 'Doctors'), el: <Doctors /> },
    can('reportSettings') && { value: 'reports', label: tr('កំណត់របាយការណ៍', 'Report settings'), el: <ReportSettings /> },
    (can('reportSettings') || can('users')) && { value: 'storage', label: tr('ផ្ទុកឯកសារ (R2)', 'Storage (R2)'), el: <StorageSettings /> },
    (can('reportSettings') || can('users')) && { value: 'security', label: tr('សុវត្ថិភាព', 'Security'), el: <SecuritySettings /> },
    can('loginHistory') && { value: 'login-history', label: tr('ប្រវត្តិចូលប្រព័ន្ធ', 'Login history'), el: <LoginHistory /> },
  ].filter(Boolean);

  if (!tabs.length) {
    return (
      <div className="card p-10 text-center text-slate-500">
        {tr('អ្នកមិនមានសិទ្ធិចូលមើលផ្នែកនេះទេ', 'You do not have permission to view this page.')}
      </div>
    );
  }

  const current = tabs.find((t) => t.value === tab) || tabs[0];
  return (
    <div>
      <PageHeader title={tr('ការកំណត់', 'Settings')} />
      <Tabs tabs={tabs} value={current.value} onChange={(v) => navigate(`/settings/${v}`)} />
      {current.el}
    </div>
  );
}
