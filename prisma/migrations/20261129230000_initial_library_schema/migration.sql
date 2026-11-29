-- Initial Session 6 schema, based on the existing Session 5 SQL model.
CREATE TABLE "categories" (
    "category_id" SERIAL NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_id")
);

CREATE TABLE "users" (
    "user_id" SERIAL NOT NULL,
    "member_number" VARCHAR(12) NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(25),
    "joined_on" DATE NOT NULL DEFAULT CURRENT_DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

CREATE TABLE "books" (
    "book_id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "author" VARCHAR(150) NOT NULL,
    "isbn" CHAR(13) NOT NULL,
    "published_year" SMALLINT,
    "total_copies" INTEGER NOT NULL DEFAULT 1,
    "available_copies" INTEGER NOT NULL DEFAULT 1,
    "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "books_pkey" PRIMARY KEY ("book_id")
);

CREATE TABLE "borrowings" (
    "borrowing_id" BIGSERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "book_id" INTEGER NOT NULL,
    "borrowed_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE NOT NULL,
    "returned_date" DATE,
    "status" VARCHAR(10) NOT NULL DEFAULT 'BORROWED',
    "notes" TEXT,
    CONSTRAINT "borrowings_pkey" PRIMARY KEY ("borrowing_id")
);

CREATE UNIQUE INDEX "categories_name_key" ON "categories"("name");
CREATE UNIQUE INDEX "users_member_number_key" ON "users"("member_number");
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "books_isbn_key" ON "books"("isbn");

ALTER TABLE "books" ADD CONSTRAINT "books_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("category_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrowings" ADD CONSTRAINT "borrowings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "borrowings" ADD CONSTRAINT "borrowings_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("book_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "users" ADD CONSTRAINT "users_member_number_format" CHECK ("member_number" ~ '^MEM-[0-9]{4,8}$');
ALTER TABLE "users" ADD CONSTRAINT "users_email_format" CHECK ("email" LIKE '%@%.%');
ALTER TABLE "books" ADD CONSTRAINT "books_published_year_valid" CHECK ("published_year" BETWEEN 1000 AND 2100);
ALTER TABLE "books" ADD CONSTRAINT "books_total_copies_positive" CHECK ("total_copies" > 0);
ALTER TABLE "books" ADD CONSTRAINT "books_available_copies_valid" CHECK ("available_copies" BETWEEN 0 AND "total_copies");
ALTER TABLE "books" ADD CONSTRAINT "books_isbn_digits" CHECK ("isbn" ~ '^[0-9]{13}$');
ALTER TABLE "borrowings" ADD CONSTRAINT "borrowings_dates_valid" CHECK ("due_date" >= "borrowed_date");
ALTER TABLE "borrowings" ADD CONSTRAINT "borrowings_return_date_valid" CHECK ("returned_date" IS NULL OR "returned_date" >= "borrowed_date");
ALTER TABLE "borrowings" ADD CONSTRAINT "borrowings_status_valid" CHECK ("status" IN ('BORROWED', 'RETURNED', 'OVERDUE'));
