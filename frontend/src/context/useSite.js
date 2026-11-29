'use client';
import { useContext } from 'react';
import { SiteContext } from './SiteStateContext';
export const useSite = () => useContext(SiteContext);
