/** Presentation only: authorization stays in the existing member/order flows. */
export function aboutPrimaryAction(member: {
  status: string;
  applicationState?: string;
} | null) {
  if (!member) return { to: '/register', key: 'create' } as const;
  if (member.status === 'approved') return { to: '/products', key: 'explore' } as const;
  if (member.status === 'rejected' || member.status === 'suspended') return { to: '/pending', key: 'accountStatus' } as const;
  if (member.applicationState === 'submitted') return { to: '/pending', key: 'status' } as const;
  return { to: '/register', key: 'continue' } as const;
}
