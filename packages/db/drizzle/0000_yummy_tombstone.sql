CREATE TABLE `activity_log` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`actor` text NOT NULL,
	`actor_type` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`details` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `agent_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`agent_id` text NOT NULL,
	`agent_type` text NOT NULL,
	`task_id` text,
	`task_type` text,
	`status` text DEFAULT 'running' NOT NULL,
	`output` text,
	`duration_seconds` integer,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`agent_id`) REFERENCES `agents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `agents` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`type` text NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`model` text DEFAULT 'opus' NOT NULL,
	`last_heartbeat_at` text,
	`config` text DEFAULT '{}' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `link_prospects` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`domain` text NOT NULL,
	`domain_rating` real,
	`monthly_traffic` integer,
	`relevance_score` real,
	`opportunity_score` real,
	`state` text DEFAULT 'discovered' NOT NULL,
	`contact_name` text,
	`contact_email` text,
	`notes` text,
	`created_at` text NOT NULL,
	`qualified_at` text,
	`won_at` text,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `outreach_campaigns` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`prospect_id` text NOT NULL,
	`prospect_domain` text NOT NULL,
	`sequence_number` integer DEFAULT 1 NOT NULL,
	`subject_line` text NOT NULL,
	`email_body` text NOT NULL,
	`to_address` text NOT NULL,
	`state` text DEFAULT 'drafted' NOT NULL,
	`sent_at` text,
	`replied_at` text,
	`follow_up_due_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`prospect_id`) REFERENCES `link_prospects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `content_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`requested_title` text NOT NULL,
	`requested_context` text,
	`requested_by_agent` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`fulfilled_by_brief_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pipeline_items` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`brief_id` text NOT NULL,
	`title` text NOT NULL,
	`primary_keyword` text NOT NULL,
	`secondary_keywords` text DEFAULT '[]' NOT NULL,
	`search_intent` text DEFAULT 'informational' NOT NULL,
	`buyer_journey_stage` text DEFAULT 'awareness' NOT NULL,
	`topic_cluster` text DEFAULT '' NOT NULL,
	`content_type` text DEFAULT 'blog_post' NOT NULL,
	`current_state` text DEFAULT 'proposed' NOT NULL,
	`priority_score` real DEFAULT 0 NOT NULL,
	`brief_data` text,
	`draft_data` text,
	`review_data` text,
	`revision_count` integer DEFAULT 0 NOT NULL,
	`target_publish_date` text,
	`published_url` text,
	`proposed_at` text,
	`approved_at` text,
	`writing_started_at` text,
	`review_started_at` text,
	`cmo_review_at` text,
	`published_at` text,
	`performance_30d` text,
	`performance_60d` text,
	`performance_90d` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `competitor_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`domain` text NOT NULL,
	`snapshot_date` text NOT NULL,
	`domain_rating` real,
	`organic_traffic` integer,
	`organic_keywords_count` integer,
	`referring_domains_count` integer,
	`top_keywords` text,
	`top_referring_domains` text,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `performance_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`pipeline_item_id` text,
	`article_title` text NOT NULL,
	`keyword` text NOT NULL,
	`check_type` text NOT NULL,
	`metrics` text DEFAULT '{}' NOT NULL,
	`classification` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`report_type` text NOT NULL,
	`report_date` text NOT NULL,
	`metrics` text DEFAULT '{}' NOT NULL,
	`content` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `technical_issues` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`issue` text NOT NULL,
	`severity` text NOT NULL,
	`category` text NOT NULL,
	`affected_urls` text DEFAULT '[]' NOT NULL,
	`recommendation` text,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `site_secrets` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sites` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`domain` text NOT NULL,
	`status` text DEFAULT 'setup' NOT NULL,
	`content_policy` text,
	`publishing_instructions` text,
	`competitors` text,
	`topic_clusters` text,
	`target_proposed_briefs` integer DEFAULT 5 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sites_domain_unique` ON `sites` (`domain`);--> statement-breakpoint
CREATE TABLE `scheduled_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`job_id` text NOT NULL,
	`task_type` text NOT NULL,
	`cron_expression` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`last_run_at` text,
	`next_run_at` text,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`task_type` text NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`priority` integer DEFAULT 1 NOT NULL,
	`claimed_at` text,
	`completed_at` text,
	`error_message` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade
);
