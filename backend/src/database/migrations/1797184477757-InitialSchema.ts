import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1797184477757 implements MigrationInterface {
  name = 'InitialSchema1797184477757';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customers" ("id" uuid NOT NULL, "name" character varying(160) NOT NULL, "document" character varying(14), "email" character varying(160), "phone" character varying(30), "street" character varying(160) NOT NULL, "number" character varying(20) NOT NULL, "complement" character varying(80), "district" character varying(80) NOT NULL, "city" character varying(80) NOT NULL, "state" character varying(2) NOT NULL, "zip_code" character varying(8) NOT NULL, "latitude" double precision, "longitude" double precision, "notes" text, "active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b942d55b92ededa770041db9de" ON "customers"  ("name") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d4e7e4ac97ef4742293d5674c1" ON "customers"  ("document") WHERE document IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL, "name" character varying(120) NOT NULL, "email" character varying(160) NOT NULL, "password_hash" character varying(100) NOT NULL, "role" character varying(20) NOT NULL, "active" boolean NOT NULL DEFAULT true, "collaborator_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_97672ac88f789774dd47f7c8be" ON "users"  ("email") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_08b3b5089d26cd923bf59c6095" ON "users"  ("collaborator_id") WHERE collaborator_id IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "collaborators" ("id" uuid NOT NULL, "name" character varying(120) NOT NULL, "email" character varying(160) NOT NULL, "phone" character varying(30), "job_title" character varying(80) NOT NULL, "skills" text array NOT NULL DEFAULT '{}', "active" boolean NOT NULL DEFAULT true, "last_latitude" double precision, "last_longitude" double precision, "last_location_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f579a5df9d66287f400806ad875" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_b210f505222bd59004a7716585" ON "collaborators"  ("email") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8a2922d495c513f0f930768945" ON "collaborators"  ("active") `,
    );
    await queryRunner.query(
      `CREATE TABLE "service_orders" ("id" uuid NOT NULL, "number" SERIAL NOT NULL, "title" character varying(160) NOT NULL, "description" text, "customer_id" uuid NOT NULL, "collaborator_id" uuid, "priority" character varying(10) NOT NULL, "estimated_minutes" integer NOT NULL, "scheduled_for" TIMESTAMP WITH TIME ZONE, "status" character varying(15) NOT NULL, "check_in_at" TIMESTAMP WITH TIME ZONE, "check_in_latitude" double precision, "check_in_longitude" double precision, "check_in_distance_m" integer, "check_out_at" TIMESTAMP WITH TIME ZONE, "check_out_latitude" double precision, "check_out_longitude" double precision, "completion_notes" text, "cancellation_reason" text, "created_by" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_914aa74962ee83b10614ea2095d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_b8304ecb069115674a75d18542" ON "service_orders"  ("number") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2560471c48d4fcafc50ad885af" ON "service_orders"  ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_00c84547a6687834f0bb849fe7" ON "service_orders"  ("collaborator_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b8fe29acc71691af512c6eebb6" ON "service_orders"  ("status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "service_order_history" ("id" uuid NOT NULL, "service_order_id" uuid NOT NULL, "from_status" character varying(15), "to_status" character varying(15) NOT NULL, "at" TIMESTAMP WITH TIME ZONE NOT NULL, "seq" integer NOT NULL, "by_user_id" uuid NOT NULL, "note" text, CONSTRAINT "PK_2b9e47f80b2c3c4744c543eb839" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a2fced2ec7832d8214c4975dc5" ON "service_order_history"  ("service_order_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD CONSTRAINT "FK_2560471c48d4fcafc50ad885af7" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD CONSTRAINT "FK_00c84547a6687834f0bb849fe77" FOREIGN KEY ("collaborator_id") REFERENCES "collaborators"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_order_history" ADD CONSTRAINT "FK_a2fced2ec7832d8214c4975dc5c" FOREIGN KEY ("service_order_id") REFERENCES "service_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_order_history" ADD CONSTRAINT "FK_a35d255b879785f07b7757fa893" FOREIGN KEY ("by_user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "service_order_history" DROP CONSTRAINT "FK_a35d255b879785f07b7757fa893"`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_order_history" DROP CONSTRAINT "FK_a2fced2ec7832d8214c4975dc5c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" DROP CONSTRAINT "FK_00c84547a6687834f0bb849fe77"`,
    );
    await queryRunner.query(
      `ALTER TABLE "service_orders" DROP CONSTRAINT "FK_2560471c48d4fcafc50ad885af7"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a2fced2ec7832d8214c4975dc5"`,
    );
    await queryRunner.query(`DROP TABLE "service_order_history"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b8fe29acc71691af512c6eebb6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_00c84547a6687834f0bb849fe7"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2560471c48d4fcafc50ad885af"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b8304ecb069115674a75d18542"`,
    );
    await queryRunner.query(`DROP TABLE "service_orders"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8a2922d495c513f0f930768945"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b210f505222bd59004a7716585"`,
    );
    await queryRunner.query(`DROP TABLE "collaborators"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_08b3b5089d26cd923bf59c6095"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_97672ac88f789774dd47f7c8be"`,
    );
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d4e7e4ac97ef4742293d5674c1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b942d55b92ededa770041db9de"`,
    );
    await queryRunner.query(`DROP TABLE "customers"`);
  }
}
