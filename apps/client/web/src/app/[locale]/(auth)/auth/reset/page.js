import { ResetScreen } from '@/features/auth/components/screens/ResetScreen';
import { authMetadata, authPage } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('reset');

export default authPage(ResetScreen);
