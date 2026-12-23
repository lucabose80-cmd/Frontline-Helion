import { createContext, useContext } from 'react';

/** Fraktion, nach der Gebäude in der Oberfläche heißen. */
export const LookContext = createContext('aurora');
export const useLook = () => useContext(LookContext);
