import { MigrationInterface, QueryRunner } from 'typeorm';

/** Encerramento da OS passa a registrar quem acompanhou o atendimento no cliente. */
export class AddCompletionReceivedBy1797210000000 implements MigrationInterface {
  name = 'AddCompletionReceivedBy1797210000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "service_orders" ADD "completion_received_by" character varying(120)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "service_orders" DROP COLUMN "completion_received_by"`,
    );
  }
}
