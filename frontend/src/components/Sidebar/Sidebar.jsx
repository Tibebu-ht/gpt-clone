import {
  MessageSquare,
  Search,
  Image as ImageIcon,
  LayoutGrid,
  Microscope,
  Code2,
  FolderKanban,
  PanelLeftClose,
  LogOut,
} from 'lucide-react';
import styles from './Sidebar.module.css';

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Sidebar({ user, onLogout }) {
  const providerLabel = user?.providers?.length
    ? user.providers
        .map(p => (p === 'github' ? 'GitHub' : 'Google'))
        .join(' · ')
    : 'Email account';

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.iconBtn}>
            <PanelLeftClose size={20} />
          </div>
        </div>
        <button className={styles.iconBtn}>
          <MessageSquare size={20} />
        </button>
      </div>

      <nav className={styles.nav}>
        <a href='#' className={styles.item}>
          <MessageSquare size={18} />
          <span>New chat</span>
        </a>
        <a href='#' className={styles.item}>
          <Search size={18} />
          <span>Search chats</span>
        </a>
        <a href='#' className={styles.item}>
          <ImageIcon size={18} />
          <span>Images</span>
        </a>
        <a href='#' className={styles.item}>
          <LayoutGrid size={18} />
          <span>Apps</span>
        </a>
        <a href='#' className={styles.item}>
          <Microscope size={18} />
          <span>Deep research</span>
        </a>
        <a href='#' className={styles.item}>
          <Code2 size={18} />
          <span>Codex</span>
        </a>
        <a href='#' className={styles.item}>
          <FolderKanban size={18} />
          <span>Projects</span>
        </a>
      </nav>

      {user && (
        <div className={styles.footer}>
          <div className={styles.user} title={user.email}>
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className={styles.avatarImg}
                referrerPolicy='no-referrer'
              />
            ) : (
              <div className={styles.avatar}>
                {getInitials(user.name, user.email)}
              </div>
            )}
            <div className={styles.userInfo}>
              <span className={styles.userName}>{user.name}</span>
              <span className={styles.userPlan}>{providerLabel}</span>
            </div>
            <button
              type='button'
              className={styles.logoutIconBtn}
              onClick={onLogout}
              title='Sign out'
              aria-label='Sign out'
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
