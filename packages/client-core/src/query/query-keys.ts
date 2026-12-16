export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  towns: {
    all: ['towns'] as const,
    detail: (id: string) => ['towns', id] as const,
  },
  users: {
    all: ['users'] as const,
    list: (query?: unknown) => ['users', 'list', query] as const,
    stats: (townId?: string) => ['users', 'stats', townId] as const,
    transfers: (query?: unknown) => ['users', 'transfers', query] as const,
    byTown: (townId: string) => ['users', 'byTown', townId] as const,
    detail: (id: string) => ['users', id] as const,
  },
  activities: {
    all: ['activities'] as const,
    list: (query?: unknown) => ['activities', 'list', query] as const,
    stats: (params?: unknown) => ['activities', 'stats', params] as const,
    byTown: (townId?: string) => ['activities', { townId }] as const,
    detail: (id: string) => ['activities', id] as const,
    memberHistory: (memberId: string) =>
      ['activities', 'memberHistory', memberId] as const,
  },
  attendance: {
    byActivity: (activityId: string) =>
      ['attendance', 'activity', activityId] as const,
    byMember: (memberId: string) => ['attendance', 'member', memberId] as const,
  },
  registrationLinks: {
    all: ['registration-links'] as const,
    list: (townId?: string) => ['registration-links', 'list', townId] as const,
    pendingReviews: (townId?: string) =>
      ['registration-links', 'pending-reviews', townId] as const,
  },
  reservations: {
    settings: ['reservations', 'settings'] as const,
    links: (activityId: string) =>
      ['reservations', 'links', activityId] as const,
    roster: (activityId: string) =>
      ['reservations', 'roster', activityId] as const,
    privateRoster: (activityId: string) =>
      ['reservations', 'private-roster', activityId] as const,
    memberSearch: (activityId: string, query: string) =>
      ['reservations', 'member-search', activityId, query] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    lists: ['notifications', 'list'] as const,
    list: (query?: unknown) => ['notifications', 'list', query] as const,
    unreadCount: ['notifications', 'unread-count'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    overview: (params?: unknown) => ['dashboard', 'overview', params] as const,
  },
  search: {
    all: ['search'] as const,
    global: (query?: unknown) => ['search', 'global', query] as const,
  },
};
