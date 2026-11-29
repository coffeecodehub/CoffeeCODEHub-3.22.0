import serviceCatalog from './service-catalog.json';
const pic1 = '/media/pic1.webp';
const pic2 = '/media/pic2.webp';
const pic3 = '/media/pic3.webp';
const pic4 = '/media/pic4.webp';
const pic5 = '/media/pic5.webp';
const pic6 = '/media/pic6.webp';
export const fallbackServices = serviceCatalog;

export const fallbackProjects = [
 { _id:'p1', slug:'library-management-system', title:'Library Management System', category:'Software', shortDescription:'A structured management solution focused on records, workflows and usability.', coverImage:pic1, techStack:['C++'], isFeatured:true },
 { _id:'p2', slug:'smart-home-management', title:'Smart Home Management', category:'IoT / Software', shortDescription:'An interactive smart-home control concept for connected environments.', coverImage:pic2, techStack:['Java'], isFeatured:true },
 { _id:'p3', slug:'ecommerce-platform', title:'E-commerce Platform', category:'Web Development', shortDescription:'A storefront experience with shopping, product and checkout flows.', coverImage:pic3, techStack:['HTML','CSS','JavaScript'], isFeatured:true },
 { _id:'p4', slug:'fitness-tracker-app', title:'Fitness Tracker App', category:'Mobile / Web', shortDescription:'A modern interface concept for tracking activity and progress.', coverImage:pic4, techStack:['React'], isFeatured:true },
 { _id:'p5', slug:'educational-platform', title:'Educational Platform', category:'EdTech', shortDescription:'An LMS-style experience for courses, quizzes and learning content.', coverImage:pic5, techStack:['WordPress'], isFeatured:false },
 { _id:'p6', slug:'business-branding', title:'Business Branding', category:'Branding', shortDescription:'A cohesive identity direction for a modern digital-first business.', coverImage:pic6, techStack:['Figma'], isFeatured:false },
];
