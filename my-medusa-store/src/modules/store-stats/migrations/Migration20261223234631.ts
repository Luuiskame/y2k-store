import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223234631 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "stats_key" drop constraint if exists "stats_key_hash_unique";`);
    this.addSql(`alter table if exists "stats_inventory_day" drop constraint if exists "stats_inventory_day_day_unique";`);
    this.addSql(`alter table if exists "stats_day" drop constraint if exists "stats_day_day_unique";`);
    this.addSql(`create table if not exists "stats_day" ("id" text not null, "day" text not null, "visitors" integer not null, "visitors_sketch" text null, "hashes" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stats_day_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_stats_day_day_unique" ON "stats_day" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_day_deleted_at" ON "stats_day" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stats_inventory_day" ("id" text not null, "day" text not null, "totals" jsonb not null, "units" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stats_inventory_day_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_stats_inventory_day_day_unique" ON "stats_inventory_day" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_inventory_day_deleted_at" ON "stats_inventory_day" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stats_key" ("id" text not null, "name" text not null, "hash" text not null, "hint" text not null, "customers" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stats_key_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_stats_key_hash_unique" ON "stats_key" ("hash") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_key_deleted_at" ON "stats_key" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stats_visit" ("id" text not null, "session_id" text not null, "visitor_id" text not null, "day" text not null, "started_at" timestamptz not null, "last_seen_at" timestamptz not null, "source" text not null, "medium" text null, "campaign" text null, "content" text null, "device" text not null, "country" text null, "city" text null, "landing" text not null, "last_page" text not null, "pages" integer not null, "new_visitor" boolean not null, "logged_in" boolean not null, "viewed_product" boolean not null, "added_to_cart" boolean not null, "reached_checkout" boolean not null, "contacted_whatsapp" boolean not null, "purchased" boolean not null, "cart_id" text null, "order_id" text null, "actions" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stats_visit_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_visit_deleted_at" ON "stats_visit" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_visit_day" ON "stats_visit" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_visit_visitor_id" ON "stats_visit" ("visitor_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_visit_cart_id" ON "stats_visit" ("cart_id") WHERE cart_id is not null AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stats_visit_order_id" ON "stats_visit" ("order_id") WHERE order_id is not null AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "stats_day" cascade;`);

    this.addSql(`drop table if exists "stats_inventory_day" cascade;`);

    this.addSql(`drop table if exists "stats_key" cascade;`);

    this.addSql(`drop table if exists "stats_visit" cascade;`);
  }

}
