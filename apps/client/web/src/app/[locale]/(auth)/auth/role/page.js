import { RoleScreen } from '@/features/auth/components/screens/RoleScreen';
import { authMetadata, authPage } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('role');

export default authPage(RoleScreen, { roleStep: true });
