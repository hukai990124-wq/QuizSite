import pages from './pages.json' with { type: 'json' };
import { defineBank } from '../../quiz_kit/typescript/define-bank.mjs';

export default defineBank({
  id: 'aws-soa',
  title: 'AWS SOA-C03 · CloudOps Engineer',
  pages,
  dataFiles: [],
});
