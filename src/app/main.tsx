import { render } from 'preact';
import { KakeboDB } from '../data/db';
import { Repo } from '../data/repo';
import { App } from './App';
import './app.css';

const repo = new Repo(new KakeboDB());
repo.init().then(() => render(<App repo={repo} />, document.getElementById('app')!));
