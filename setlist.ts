export type SectionType =
  | 'intro'
  | 'verse'
  | 'pre'
  | 'chorus'
  | 'bridge'
  | 'solo'
  | 'outro';

export interface SongSection {
  id: string;
  code: string;
  label: string;
  type: SectionType;
  count: string | null;
  lines: string[];
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  bpm?: number;
  timeSig?: string;
  sections: SongSection[];
  isCustomized?: boolean;
}

export interface EventTimestamp {
  seconds: number;
  nanoseconds?: number;
}

export interface BandEvent {
  id: string;
  name: string;
  date?: string;
  notes?: string;
  songIds: string[];
  publishedBy?: string;
  bandName?: string;
  publishedAt?: EventTimestamp | null;
  isBandPublished?: boolean;
}

export interface BandMember {
  email?: string;
  role: 'leader' | 'musician';
}

export interface BandData {
  code: string;
  name: string;
  leaderUid: string;
  members?: Record<string, BandMember>;
}

export interface LiveRoomState {
  songId: string;
  activeEventPlaylist?: string[] | null;
  activeEventIndex?: number;
  activeSectionId?: string | null;
  activeSectionCode?: string | null;
  activeSectionIndex?: number | null;
  scrollStamp?: number;
  masterUid?: string;
}

export type HomeTab = 'songs' | 'events' | 'band';
export type EventsScope = 'all' | 'band';
export type LiveRole = 'off' | 'master' | 'slave';
export type EventSource = 'personal' | 'band';
export type DrawTool = 'pen' | 'highlighter' | 'text' | 'eraser' | null;
export type TextSizeClass = 'size-sm' | 'size-base' | 'size-lg' | 'size-xl' | 'size-2xl';
export type FontWeightStyle = 'normal' | 'bold';

export interface ReaderSettings {
  onlyLyrics: boolean;
  chordColor: string;
  textSize: TextSizeClass;
  lyricWeight: FontWeightStyle;
  chordWeight: FontWeightStyle;
}

export interface SyncOpenOptions {
  sectionId?: string | null;
  sectionCode?: string | null;
  sectionIndex?: number | null;
  scrollStamp?: number;
  fromRemote?: boolean;
}

export interface OfflineQueueItem {
  type:
    | 'custom_song'
    | 'global_song_update'
    | 'global_song_add'
    | 'event_set'
    | 'event_add'
    | 'annotation';
  docId?: string;
  payload?: Record<string, unknown>;
  imageData?: string;
  queuedAt: number;
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
  isOfflineLocal?: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}
