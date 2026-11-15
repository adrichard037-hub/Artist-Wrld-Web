import { Redirect } from 'expo-router';

import { useAuth } from '@/lib/AuthContext';

export default function Index() {
  const { user } = useAuth();
  return <Redirect href={user ? '/home' : '/login'} />;
}