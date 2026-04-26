import { useAuth } from "../../context/AuthContext.js";

export const useFeatureFlag = () => {
  const { subscriptionPlan, role } = useAuth();

  // Super Admin luôn có quyền truy cập mọi tính năng
  if (role === 'super-admin') {
    return {
      isPro: true,
      plan: 'PRO'
    };
  }

  const isPro = subscriptionPlan === 'PRO';

  return {
    isPro,
    plan: subscriptionPlan || 'FREE'
  };
};
