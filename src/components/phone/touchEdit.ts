// Inside the phone view there is no hover and no double-click: notes and tasks open for editing
// with one tap, and their small pin / delete buttons are always shown.

import { createContext, useContext } from 'react';

export const TouchEditContext = createContext(false);

export const useTouchEdit = (): boolean => useContext(TouchEditContext);
