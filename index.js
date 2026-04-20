class User {
  constructor(userId, name, email) {
    if (new.target === User) {
      throw new Error("User is abstract and cannot be instantiated directly.");
    }
    this._userId = userId;
    this._name = name;
    this._email = email;
  }

  get userId() {
    return this._userId;
  }
  get name() {
    return this._name;
  }
  get email() {
    return this._email;
  }

  /** @abstract */
  get borrowLimit() {
    throw new Error(`${this.constructor.name} must implement borrowLimit`);
  }

  /** @abstract */
  get userType() {
    throw new Error(`${this.constructor.name} must implement userType`);
  }

  /** @abstract */
  get loanDurationDays() {
    throw new Error(`${this.constructor.name} must implement loanDurationDays`);
  }

  /** Observer callback — called by NotificationService */
  notify(message) {
    console.log(`[NOTIFICATION → ${this._name}]: ${message}`);
  }

  toString() {
    return `${this.userType}(id=${this._userId}, name="${this._name}")`;
  }
}

class Student extends User {
  get borrowLimit() {
    return 3;
  }
  get userType() {
    return "Student";
  }
  get loanDurationDays() {
    return 14;
  }
}

class Teacher extends User {
  get borrowLimit() {
    return 10;
  }
  get userType() {
    return "Teacher";
  }
  get loanDurationDays() {
    return 30;
  }
}

// ── Factory Pattern ──────────────────────────────────────────

class UserFactory {
  static #counter = 0;

  static create(userType, name, email) {
    const uid = `U${String(++UserFactory.#counter).padStart(4, "0")}`;

    switch (userType.toLowerCase()) {
      case "student":
        return new Student(uid, name, email);
      case "teacher":
        return new Teacher(uid, name, email);
      default:
        throw new Error(
          `Unknown user type: "${userType}". Valid options: "student", "teacher".`,
        );
    }
  }
}

// ============================================================
// SUBSYSTEM 2 — BOOK MANAGEMENT
// ============================================================

class Book {
  constructor(isbn, title, author, year) {
    this._isbn = isbn;
    this._title = title;
    this._author = author;
    this._year = year;
    this._isAvailable = true;
  }

  get isbn() {
    return this._isbn;
  }
  get title() {
    return this._title;
  }
  get author() {
    return this._author;
  }
  get year() {
    return this._year;
  }
  get isAvailable() {
    return this._isAvailable;
  }

  markBorrowed() {
    if (!this._isAvailable) {
      throw new Error(`Book "${this._title}" is already borrowed.`);
    }
    this._isAvailable = false;
  }

  markReturned() {
    this._isAvailable = true;
  }

  toString() {
    const status = this._isAvailable ? "Available" : "Borrowed";
    return `Book(isbn=${this._isbn}, title="${this._title}" [${status}])`;
  }
}

// ============================================================
// SUBSYSTEM 3 — BORROWING SYSTEM
// ============================================================

class BorrowTransaction {
  static #counter = 0;

  constructor(user, book, dueDate) {
    this._transactionId = `T${String(++BorrowTransaction.#counter).padStart(5, "0")}`;
    this._user = user;
    this._book = book;
    this._borrowDate = new Date();
    this._dueDate = dueDate;
    this._returnDate = null;
  }

  get transactionId() {
    return this._transactionId;
  }
  get user() {
    return this._user;
  }
  get book() {
    return this._book;
  }
  get dueDate() {
    return this._dueDate;
  }
  get isReturned() {
    return this._returnDate !== null;
  }

  isOverdue() {
    return !this.isReturned && new Date() > this._dueDate;
  }

  completeReturn() {
    this._returnDate = new Date();
  }

  toString() {
    const status = this.isReturned
      ? "Returned"
      : this.isOverdue()
        ? "OVERDUE"
        : "Active";
    return `Transaction(${this._transactionId}: ${this._user.name} ← "${this._book.title}" [${status}])`;
  }
}

// ── Observer Pattern ─────────────────────────────────────────

class Observer {
  /** @abstract */
  update(message) {
    throw new Error("Observer subclass must implement update(message)");
  }
}

class UserObserver extends Observer {
  constructor(user) {
    super();
    this._user = user;
  }

  update(message) {
    this._user.notify(message);
  }
}

class NotificationService {
  constructor() {
    this._observers = new Map();
  }

  subscribe(user) {
    this._observers.set(user.userId, new UserObserver(user));
  }

  unsubscribe(user) {
    this._observers.delete(user.userId);
  }

  notifyUser(user, message) {
    const obs = this._observers.get(user.userId);
    if (obs) obs.update(message);
  }

  notifyOverdueUsers(transactions) {
    const overdue = transactions.filter((t) => t.isOverdue());
    if (overdue.length === 0) {
      console.log("[NotificationService]: No overdue books detected.");
      return [];
    }
    for (const tx of overdue) {
      const today = new Date();
      const msPerDay = 1000 * 60 * 60 * 24;
      const daysLate = Math.ceil((today - tx.dueDate) / msPerDay);
      this.notifyUser(
        tx.user,
        `Book "${tx.book.title}" is overdue by ${daysLate} day(s). ` +
          `Please return it as soon as possible.`,
      );
    }
    return overdue;
  }
}

// ============================================================
// CORE — LibrarySystem (Singleton)
// ============================================================

class LibrarySystem {
  static #instance = null;

  constructor() {
    // Enforce Singleton
    if (LibrarySystem.#instance) {
      return LibrarySystem.#instance;
    }
    this._books = new Map(); // isbn → Book
    this._users = new Map(); // userId → User
    this._transactions = [];
    this._notificationService = new NotificationService();
    LibrarySystem.#instance = this;
    console.log("[LibrarySystem]: System initialised (Singleton).");
  }

  static getInstance() {
    if (!LibrarySystem.#instance) {
      new LibrarySystem();
    }
    return LibrarySystem.#instance;
  }

  // ── User Management ───────────────────────────────────────

  addUser(user) {
    if (this._users.has(user.userId)) {
      throw new Error(`User ${user.userId} already registered.`);
    }
    this._users.set(user.userId, user);
    this._notificationService.subscribe(user);
    console.log(`[+] User registered: ${user}`);
  }

  getUser(userId) {
    if (!this._users.has(userId)) {
      throw new Error(`User "${userId}" not found.`);
    }
    return this._users.get(userId);
  }

  // ── Book Management ───────────────────────────────────────

  addBook(book) {
    if (this._books.has(book.isbn)) {
      throw new Error(`Book ISBN ${book.isbn} already in catalogue.`);
    }
    this._books.set(book.isbn, book);
    console.log(`[+] Book added: ${book}`);
  }

  getBook(isbn) {
    if (!this._books.has(isbn)) {
      throw new Error(`Book ISBN "${isbn}" not found.`);
    }
    return this._books.get(isbn);
  }

  // ── Borrowing System ──────────────────────────────────────

  borrowBook(userId, isbn) {
    const user = this.getUser(userId);
    const book = this.getBook(isbn);

    const active = this._activeLoansFor(user);
    if (active.length >= user.borrowLimit) {
      throw new Error(
        `${user.name} has reached their borrow limit (${user.borrowLimit} books).`,
      );
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + user.loanDurationDays);

    book.markBorrowed();
    const tx = new BorrowTransaction(user, book, dueDate);
    this._transactions.push(tx);
    console.log(`[✓] Borrow recorded: ${tx} | Due: ${dueDate.toDateString()}`);
    return tx;
  }

  returnBook(transactionId) {
    const tx = this._findTransaction(transactionId);
    if (tx.isReturned) {
      throw new Error(`Transaction ${transactionId} already closed.`);
    }
    tx.completeReturn();
    tx.book.markReturned();
    console.log(`[✓] Book returned: "${tx.book.title}" by ${tx.user.name}`);
  }

  // ── Views ─────────────────────────────────────────────────

  viewBorrowedBooks(userId) {
    const user = this.getUser(userId);
    const active = this._activeLoansFor(user);
    console.log(`\n── Active loans for ${user.name} (${user.userType}) ──`);
    if (active.length === 0) {
      console.log("  No active loans.");
    } else {
      for (const tx of active) {
        const flag = tx.isOverdue() ? " ⚠ OVERDUE" : "";
        console.log(
          `  ${tx.transactionId}: "${tx.book.title}" (due ${tx.dueDate.toDateString()})${flag}`,
        );
      }
    }
    console.log("");
  }

  viewAllBooks() {
    console.log("\n── Book Catalogue ──");
    for (const book of this._books.values()) {
      console.log(`  ${book}`);
    }
    console.log("");
  }

  // ── Notifications ─────────────────────────────────────────

  checkOverdue() {
    console.log("\n── Checking for overdue loans ──");
    this._notificationService.notifyOverdueUsers(this._transactions);
    console.log("");
  }

  // ── Private helpers ───────────────────────────────────────

  _activeLoansFor(user) {
    return this._transactions.filter(
      (t) => t.user.userId === user.userId && !t.isReturned,
    );
  }

  _findTransaction(txId) {
    const tx = this._transactions.find((t) => t.transactionId === txId);
    if (!tx) throw new Error(`Transaction "${txId}" not found.`);
    return tx;
  }
}

// ============================================================
// DEMO — Main execution
// ============================================================

console.log("=".repeat(55));
console.log("  LIBRARY MANAGEMENT SYSTEM — Demo Run");
console.log("=".repeat(55));
console.log("");

// ── Singleton: only one system instance ─────────────────────
const lib = LibrarySystem.getInstance();
const lib2 = LibrarySystem.getInstance();
console.log(`[Singleton check] lib === lib2 → ${lib === lib2}\n`);

// ── Factory: create users without knowing concrete classes ───
const alice = UserFactory.create("student", "Alice Martin", "alice@uni.edu");
const bob = UserFactory.create("teacher", "Prof. Bob Chen", "bob@uni.edu");
const carol = UserFactory.create("student", "Carol Diop", "carol@uni.edu");

lib.addUser(alice);
lib.addUser(bob);
lib.addUser(carol);

// ── Add books to catalogue ───────────────────────────────────
const b1 = new Book(
  "978-0-13-468599-1",
  "Clean Code",
  "Robert C. Martin",
  2008,
);
const b2 = new Book(
  "978-0-201-63361-0",
  "Design Patterns",
  "Gang of Four",
  1994,
);
const b3 = new Book(
  "978-0-13-235088-4",
  "The Pragmatic Programmer",
  "Hunt & Thomas",
  1999,
);
const b4 = new Book(
  "978-0-06-112008-4",
  "To Kill a Mockingbird",
  "Harper Lee",
  1960,
);

lib.addBook(b1);
lib.addBook(b2);
lib.addBook(b3);
lib.addBook(b4);

lib.viewAllBooks();

// ── Borrow books ─────────────────────────────────────────────
const tx1 = lib.borrowBook(alice.userId, "978-0-13-468599-1");
const tx2 = lib.borrowBook(alice.userId, "978-0-201-63361-0");
const tx3 = lib.borrowBook(bob.userId, "978-0-13-235088-4");

lib.viewBorrowedBooks(alice.userId);
lib.viewBorrowedBooks(bob.userId);

// ── Simulate overdue (back-date the due date by 3 days) ──────
console.log("── Simulating an overdue book (back-dating due date) ──");
const past = new Date();
past.setDate(past.getDate() - 3);
tx1._dueDate = past;

// ── Observer: check and notify overdue users ─────────────────
lib.checkOverdue();

// ── Return a book ────────────────────────────────────────────
lib.returnBook(tx1.transactionId);
lib.viewBorrowedBooks(alice.userId);

// ── Borrow limit enforcement ─────────────────────────────────
const tx4 = lib.borrowBook(carol.userId, "978-0-06-112008-4");
console.log("\n── Testing borrow limit for Carol (limit = 3) ──");
try {
  lib.borrowBook(carol.userId, "978-0-13-468599-1"); // Now available again
  lib.borrowBook(carol.userId, "978-0-201-63361-0");
  lib.borrowBook(carol.userId, "978-0-13-235088-4"); // Should throw
} catch (e) {
  console.log(`[Error caught] ${e.message}\n`);
}

console.log("=".repeat(55));
console.log("  Demo complete.");
console.log("=".repeat(55));
