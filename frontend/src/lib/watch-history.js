import { fetchUserList, saveUserListItem } from '../api/userLists';

export function readWatchHistory(token) {
  return fetchUserList('watched', token);
}

export function setWatched(token, item, watched) {
  return saveUserListItem('watched', token, item, watched);
}
