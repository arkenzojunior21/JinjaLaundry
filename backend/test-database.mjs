import {randomUUID} from 'node:crypto';
import {connect,migrate} from './postgres.mjs';
import {seedDemo} from './demo-fixtures.mjs';

export async function testDatabase() {
  const owner = connect();
  const schema = 'jinja_test_'+randomUUID().replaceAll('-','');
  await owner.query('CREATE SCHEMA '+schema);
  const scoped = () => connect({options:'-c search_path='+schema});
  const pool = scoped();
  async function close() {
    try { await owner.query('DROP SCHEMA '+schema+' CASCADE'); }
    finally { await owner.end(); }
  }
  try { await migrate(pool); await seedDemo(pool); }
  catch (error) { await close(); throw error; }
  finally { await pool.end(); }
  return {connect:scoped,close};
}
