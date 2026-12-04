export const getSubscriptionExpiryMeta = (subscription) => {
  const endDateRaw = subscription?.endDate;
  if (!endDateRaw) {
    return {
      hasEndDate: false,
      endDate: null,
      formattedDate: 'Not Set',
      daysLeft: null,
      isExpired: false,
      isExpiringSoon: false,
      planName: subscription?.planName || 'Active Plan',
    };
  }

  const endDate = new Date(endDateRaw);
  if (Number.isNaN(endDate.getTime())) {
    return {
      hasEndDate: false,
      endDate: null,
      formattedDate: 'Not Set',
      daysLeft: null,
      isExpired: false,
      isExpiringSoon: false,
      planName: subscription?.planName || 'Active Plan',
    };
  }

  const diffMs = endDate.getTime() - Date.now();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const isExpired = diffMs < 0;
  const isExpiringSoon = daysLeft <= 5;

  const formattedDate = endDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return {
    hasEndDate: true,
    endDate,
    formattedDate,
    daysLeft,
    isExpired,
    isExpiringSoon,
    planName: subscription?.planName || 'Active Plan',
  };
};

