import { RegisterScreen } from '@/features/auth/components/screens/RegisterScreen';
import { authMetadata, authPage } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('register');
export default authPage(RegisterScreen);
