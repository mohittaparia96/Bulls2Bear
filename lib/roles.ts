// Team roles and what each one may do. Safe to import from client and server code.
export type Role = 'STUDENT' | 'CONTENT' | 'ADMIN' | 'SUPER_ADMIN';

export const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super admin', ADMIN: 'Admin', CONTENT: 'Content manager', STUDENT: 'Student',
};
export const STAFF_ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'CONTENT'];

export const isStaff = (r?: string | null) => r === 'SUPER_ADMIN' || r === 'ADMIN' || r === 'CONTENT';
export const isAdminRole = (r?: string | null) => r === 'SUPER_ADMIN' || r === 'ADMIN';
export const isSuper = (r?: string | null) => r === 'SUPER_ADMIN';

export type Perm =
  | 'overview.view'    // business overview: revenue, orders, students, enquiries
  | 'videos.view'      // open the video manager
  | 'videos.upload'    // add new videos, edit titles/descriptions, replace (re-upload) videos, manage shorts
  | 'videos.delete'    // remove videos and shorts
  | 'videos.pricing'   // mark a video free or paid
  | 'courses.manage'   // create, edit, publish/unpublish, delete courses and change prices
  | 'students.grant'   // give a student access to a course
  | 'newsletter.write'   // write and edit newsletter drafts, submit them for approval
  | 'newsletter.approve' // approve or send back newsletters, publish, send emails, unpublish, delete
  | 'control.board';   // switches, team accounts, activity logs

const MATRIX: Record<Perm, Role[]> = {
  'overview.view': ['SUPER_ADMIN', 'ADMIN'],
  'videos.view': ['SUPER_ADMIN', 'ADMIN', 'CONTENT'],
  'videos.upload': ['SUPER_ADMIN', 'ADMIN', 'CONTENT'],
  'videos.delete': ['SUPER_ADMIN', 'ADMIN'],
  'videos.pricing': ['SUPER_ADMIN', 'ADMIN'],
  'courses.manage': ['SUPER_ADMIN', 'ADMIN'],
  'students.grant': ['SUPER_ADMIN', 'ADMIN'],
  'newsletter.write': ['SUPER_ADMIN', 'ADMIN', 'CONTENT'],
  'newsletter.approve': ['SUPER_ADMIN', 'ADMIN'],
  'control.board': ['SUPER_ADMIN'],
};

export const can = (role: string | null | undefined, perm: Perm) => !!role && (MATRIX[perm] as string[]).includes(role);

/** Where a team member lands after logging in. */
export const staffHome = (role?: string | null) => (isAdminRole(role) ? '/admin' : isStaff(role) ? '/admin/videos' : '/dashboard');
