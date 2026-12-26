import { ChevronDown, LogOut } from 'lucide-react';
import styles from './ChatHeader.module.css';

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function ChatHeader({ user, onLogout }) {
  const initials = getInitials(user?.name, user?.email);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <span>ChatGPT</span>
        <ChevronDown size={16} />
      </div>
      <div className={styles.right}>
        {user && (
          <div className={styles.userBadge} title={user.email}>
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className={styles.avatarImg}
                referrerPolicy='no-referrer'
              />
            ) : (
              <div className={styles.avatar}>{initials}</div>
            )}
            <span className={styles.userName}>{user.name}</span>
          </div>
        )}
        <button
          type='button'
          className={styles.logoutBtn}
          onClick={onLogout}
          title='Sign out'
          aria-label='Sign out'
        >
          <LogOut size={16} />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
