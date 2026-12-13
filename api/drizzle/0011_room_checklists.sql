CREATE TABLE "checklist_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"location_kind" text,
	"location_id" text,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"author_id" text NOT NULL,
	"approved_by_id" text,
	"approved_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"deleted_at" text,
	CONSTRAINT "checklist_templates_status_check" CHECK ("checklist_templates"."status" in ('draft', 'testing', 'approved', 'retired')),
	CONSTRAINT "checklist_templates_kind_check" CHECK ("checklist_templates"."location_kind" is null or "checklist_templates"."location_kind" in ('laboratory', 'classroom', 'administration', 'special', 'other')),
	CONSTRAINT "checklist_templates_scope_check" CHECK (("checklist_templates"."location_kind" is null) <> ("checklist_templates"."location_id" is null)),
	CONSTRAINT "checklist_templates_items_check" CHECK (jsonb_typeof("checklist_templates"."items") = 'array')
);
--> statement-breakpoint
CREATE TABLE "room_preparation_checks" (
	"preparation_id" text NOT NULL,
	"item_key" text NOT NULL,
	"checked_by_id" text NOT NULL,
	"checked_at" text NOT NULL,
	CONSTRAINT "room_preparation_checks_preparation_id_item_key_pk" PRIMARY KEY("preparation_id","item_key")
);
--> statement-breakpoint
CREATE TABLE "room_preparations" (
	"id" text PRIMARY KEY NOT NULL,
	"location_id" text NOT NULL,
	"service_request_id" text,
	"template_id" text,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"assigned_to_id" text,
	"created_by_id" text NOT NULL,
	"due_at" text,
	"enforce_required" boolean DEFAULT true NOT NULL,
	"responsibility_ack_by_id" text,
	"responsibility_ack_at" text,
	"note" text,
	"completed_by_id" text,
	"completed_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"deleted_at" text,
	CONSTRAINT "room_preparations_status_check" CHECK ("room_preparations"."status" in ('pending', 'in_progress', 'completed', 'cancelled')),
	CONSTRAINT "room_preparations_items_check" CHECK (jsonb_typeof("room_preparations"."items") = 'array'),
	CONSTRAINT "room_preparations_ack_check" CHECK ("room_preparations"."enforce_required" or ("room_preparations"."responsibility_ack_by_id" is not null and "room_preparations"."responsibility_ack_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "service_requests" ADD COLUMN "location_id" text;--> statement-breakpoint
ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparation_checks" ADD CONSTRAINT "room_preparation_checks_preparation_id_room_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."room_preparations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparation_checks" ADD CONSTRAINT "room_preparation_checks_checked_by_id_users_id_fk" FOREIGN KEY ("checked_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_service_request_id_service_requests_id_fk" FOREIGN KEY ("service_request_id") REFERENCES "public"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_template_id_checklist_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."checklist_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_assigned_to_id_users_id_fk" FOREIGN KEY ("assigned_to_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_responsibility_ack_by_id_users_id_fk" FOREIGN KEY ("responsibility_ack_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_preparations" ADD CONSTRAINT "room_preparations_completed_by_id_users_id_fk" FOREIGN KEY ("completed_by_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "checklist_templates_kind_idx" ON "checklist_templates" USING btree ("location_kind");--> statement-breakpoint
CREATE INDEX "checklist_templates_location_idx" ON "checklist_templates" USING btree ("location_id");--> statement-breakpoint
CREATE INDEX "room_preparations_location_idx" ON "room_preparations" USING btree ("location_id");--> statement-breakpoint
CREATE INDEX "room_preparations_assigned_idx" ON "room_preparations" USING btree ("assigned_to_id");--> statement-breakpoint
CREATE INDEX "room_preparations_status_idx" ON "room_preparations" USING btree ("status");--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "services_location_idx" ON "service_requests" USING btree ("location_id");
--> statement-breakpoint
-- Solicitudes existentes: la sala sale del numero de laboratorio cargado como texto
UPDATE "service_requests" SET "location_id" = "locations"."id" FROM "locations" WHERE "service_requests"."location_id" IS NULL AND "service_requests"."lab_number" IS NOT NULL AND "locations"."kind" = 'laboratory' AND "locations"."deleted_at" IS NULL AND "locations"."number"::text = trim("service_requests"."lab_number");
