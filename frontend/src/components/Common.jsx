import {Blocks,Sun,Moon,AlertCircle} from 'lucide-react';
export function Mark(){return <span className="mark"><Blocks size={18}/></span>}
export function Brand(){return <span className="brand"><Mark/>FrontendForge</span>}
export function IconButton({icon:Icon,label,...props}){return <button type="button" className="icon-button" title={label} aria-label={label} {...props}><Icon size={16}/></button>}
export function ThemeButton({theme,toggle}){return <IconButton icon={theme==='dark'?Sun:Moon} label="Toggle theme" onClick={toggle}/>}
export function ErrorNotice({message,retry}){return <div className="error" role="alert"><AlertCircle size={16}/><span>{message}</span>{retry&&<button onClick={retry}>Retry</button>}</div>}
