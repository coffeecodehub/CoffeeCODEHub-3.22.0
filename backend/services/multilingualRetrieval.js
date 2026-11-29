"use strict";

const serviceGuide = require("./supportServiceGuide");

function retrieveMultilingual(
    classification,
    history,
    documents
) {
    const {matchQuestion} = require("./websiteAssistant");

    const query = String(
        classification.searchQuery || ""
    ).trim();

    if (!query) return [];

    const matches = matchQuestion(
        query,
        history,
        documents
    );

    const topic = serviceGuide.keyFor(query);

    const service = serviceGuide.services.find(
        s => s.key === topic
    );

    // Preserve focused retrieval for sensitive questions.
    if (classification.intent !== "project") {
        return matches.slice(0, 8);
    }

    if (!service?.slug) {
        return matches.slice(0, 8);
    }

    const url = "/services/" + service.slug;

    const scopedMatches = matches.filter(
        d => d.url === url
    );

    if (scopedMatches.length) {
        return scopedMatches.slice(0, 8);
    }

    // Service-level fallback for project enquiries only.
    const scoped = documents.filter(
        d => d.url === url &&
        ["services", "process"].includes(d.kind)
    );

    return scoped.slice(0, 8);
}

module.exports = {retrieveMultilingual};
