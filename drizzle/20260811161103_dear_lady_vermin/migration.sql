CREATE TABLE `companies` (
	`company_cd` integer PRIMARY KEY,
	`rr_cd` integer,
	`company_name` text,
	`company_name_k` text,
	`company_name_h` text,
	`company_name_r` text,
	`company_url` text,
	`company_type` integer,
	`e_status` integer,
	`e_sort` integer
);
--> statement-breakpoint
CREATE TABLE `lines` (
	`line_cd` integer PRIMARY KEY,
	`company_cd` integer,
	`line_name` text,
	`line_name_k` text,
	`line_name_h` text,
	`line_color_c` text,
	`line_color_t` text,
	`line_type` integer,
	`lon` real,
	`lat` real,
	`zoom` integer,
	`e_status` integer,
	`e_sort` integer
);
--> statement-breakpoint
CREATE TABLE `station_joins` (
	`line_cd` integer NOT NULL,
	`station_cd1` integer NOT NULL,
	`station_cd2` integer NOT NULL,
	CONSTRAINT `station_joins_pk` PRIMARY KEY(`line_cd`, `station_cd1`, `station_cd2`)
);
--> statement-breakpoint
CREATE TABLE `stations` (
	`station_cd` integer PRIMARY KEY,
	`station_g_cd` integer,
	`station_name` text,
	`station_name_k` text,
	`station_name_r` text,
	`line_cd` integer,
	`pref_cd` integer,
	`post` text,
	`address` text,
	`lon` real,
	`lat` real,
	`open_ymd` text,
	`close_ymd` text,
	`e_status` integer,
	`e_sort` integer
);
