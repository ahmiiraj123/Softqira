import {Pool} from 'pg';
import {createLinksProfileApi,createLinksProfileStore} from './profile.mjs';
const db=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:30000,statement_timeout:12000});
db.on('error',e=>console.error('Links profile pool',e.code||e.name));
export default {fetch:createLinksProfileApi({store:createLinksProfileStore(db)})};
