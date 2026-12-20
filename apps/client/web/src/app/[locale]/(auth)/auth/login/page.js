import { LoginScreen } from '@/features/auth/components/screens/LoginScreen';
import { authMetadata, authPage } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('login');
export default authPage(LoginScreen);
