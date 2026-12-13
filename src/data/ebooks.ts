
import type { EBook } from '../types/reading';

/* ========================================
   DEMONSTRATION E-BOOK CONTENT

   Replace with authorized library
   resources during backend integration.
======================================== */

export const ebookCatalog: EBook[] = [
    {
        bookId: 'BOOK-001',

        pages: [
            {
                title: 'Chapter 1 — Introduction to Information Technology',

                paragraphs: [
                    'Information technology involves the use of computers, software, networks, and digital systems to process, store, and communicate information.',

                    'Information technology supports education, research, communication, and organizational operations.',

                    'Understanding the basic concepts of information technology helps users effectively and responsibly interact with digital resources.'
                ]
            },

            {
                title: 'Chapter 2 — Computer Hardware and Software',

                paragraphs: [
                    'Computer hardware refers to the physical components of a computer system, including processors, memory, storage devices, and peripherals.',

                    'Software consists of instructions that direct computer hardware to perform specific tasks.',

                    'Operating systems manage computer resources, while application software helps users perform activities such as writing, calculating, and communicating.'
                ]
            },

            {
                title: 'Chapter 3 — Computer Networks',

                paragraphs: [
                    'A computer network connects devices so that they can exchange information and share resources.',

                    'Local area networks connect devices within a limited geographical area, while wide area networks connect devices across larger distances.',

                    'Networks allow libraries to provide electronic resources, online catalogs, and digital services to their users.'
                ]
            },

            {
                title: 'Chapter 4 — Information Security',

                paragraphs: [
                    'Information security protects information from unauthorized access, modification, disclosure, and destruction.',

                    'Strong passwords, appropriate access controls, and responsible information handling contribute to the protection of digital resources.',

                    'Users should respect privacy, intellectual property, and the acceptable use policies of information systems.'
                ]
            }
        ]
    }
];

/* ========================================
   RETRIEVE ELECTRONIC BOOK
======================================== */

export function getEBookById(
    bookId: string
): EBook | undefined {

    return ebookCatalog.find(
        (ebook) => ebook.bookId === bookId
    );
}
