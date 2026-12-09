import {useEffect,useState} from 'react';
export function useTheme(){const [theme,setTheme]=useState(()=>localStorage.getItem('forge-theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('forge-theme',theme)},[theme]);return [theme,()=>setTheme(t=>t==='dark'?'light':'dark')];}
