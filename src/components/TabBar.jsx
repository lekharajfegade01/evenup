import { Photo, useApp } from './ui.jsx';

const ICONS = {
  groups: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.9 3.5 2.8 3.5 5.4" /></>,
  activity: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  report: <><path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M8 17v-3M11.5 17v-6M15 17v-4" /></>,
  analysis: <><path d="M10.5 4.6A8.2 8.2 0 1 0 19.4 13.5H10.5Z" /><path d="M14.5 3.2a8 8 0 0 1 6.3 6.3h-6.3Z" /></>,
  account: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.5 18.8c.8-2.3 2.8-3.8 5.5-3.8s4.7 1.5 5.5 3.8" /></>,
  add: <path d="M12 5v14M5 12h14" />,
};
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;

/** Bottom bar of the soft themes. Inside a group it shows that group's people, activity and report. */
export default function TabBar({ group, addLabel, onAdd, onPeople, onContacts, onActivity, hasReport }) {
  const { openProfile, user } = useApp();
  const tab = (icon, text) => <><Icon name={icon} />{text}</>;
  return (
    <nav className="tabbar" aria-label="Main">
      <a href="#/" aria-current={group ? undefined : 'page'}>{tab('groups', 'Groups')}</a>
      {group && <button type="button" onClick={onPeople}>{tab('people', 'People')}</button>}
      {!group && <button type="button" onClick={onContacts}>{tab('people', 'Contacts')}</button>}
      <button type="button" className="add" aria-label={addLabel} onClick={onAdd}><Icon name="add" /></button>
      {group && <button type="button" onClick={onActivity}>{tab('activity', 'Activity')}</button>}
      {group && <button type="button" disabled={!hasReport} onClick={() => { location.hash = `#/report/${group.id}`; }}>{tab('report', 'Report')}</button>}
      {!group && <a href="#/analysis">{tab('analysis', 'Analysis')}</a>}
      {!group && openProfile && <button type="button" className="account" onClick={openProfile}><Photo src={user?.photo} className="icon" fallback={<Icon name="account" />} />Account</button>}
    </nav>
  );
}
