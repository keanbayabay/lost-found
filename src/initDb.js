const db = require('./db');

async function init() {
  await db.schema.hasTable('users').then(exists => {
    if (!exists) {
      return db.schema.createTable('users', t => {
        t.increments('id').primary();
        t.string('username').notNullable().unique();
        t.string('password').notNullable();
        t.string('role').notNullable().defaultTo('user'); // user or admin
      });
    }
  });

  await db.schema.hasTable('reports').then(exists => {
    if (!exists) {
      return db.schema.createTable('reports', t => {
        t.increments('id').primary();
        t.integer('user_id').notNullable().references('id').inTable('users');
        t.string('type').notNullable(); // lost or found
        t.string('category');
        t.text('description');
        t.string('location');
        t.datetime('datetime');
        t.text('contact_info'); // email and/or phone for the report
        t.string('status').notNullable().defaultTo('pending'); // pending, approved, rejected, archived
        t.datetime('created_at').defaultTo(db.fn.now());
      });
    } else {
      // Add contact_info column if it doesn't exist
      return db.schema.hasColumn('reports', 'contact_info').then(exists => {
        if (!exists) {
          return db.schema.table('reports', t => {
            t.text('contact_info');
          });
        }
      });
    }
  });

  await db.schema.hasTable('claims').then(exists => {
    if (!exists) {
      return db.schema.createTable('claims', t => {
        t.increments('id').primary();
        t.integer('report_id').notNullable().references('id').inTable('reports');
        t.integer('user_id').notNullable().references('id').inTable('users');
        t.string('proof');
        t.string('status').notNullable().defaultTo('pending'); // pending, approved, rejected, claimed
        t.datetime('created_at').defaultTo(db.fn.now());
      });
    }
  });

  // maybe logs table
  await db.schema.hasTable('logs').then(exists => {
    if (!exists) {
      return db.schema.createTable('logs', t => {
        t.increments('id').primary();
        t.integer('admin_id').references('id').inTable('users');
        t.string('action');
        t.timestamp('created_at').defaultTo(db.fn.now());
      });
    }
  });

  console.log('Database initialized');
}

init().catch(err => console.error(err));
