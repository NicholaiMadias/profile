"use client";

import Link from "next/link";
import { useState } from "react";
import { findArticles, topics } from "../lib/blog-index.js";
import styles from "./ArticleIndex.module.css";

export function ArticleIndex() {
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const articles = findArticles(search, topic);

  return (
    <section className={styles.index} id="article-index" aria-labelledby="article-index-title">
      <h2 id="article-index-title">Browse articles</h2>
      <p>Find guides, case studies, and stories by keyword or topic.</p>
      <div className={styles.filters}>
        <label>Search articles
          <input type="search" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} placeholder="Try Intune or privacy" />
        </label>
        <label>Topic
          <select value={topic} onChange={(event) => setTopic(event.target.value)}>
            <option value="">All topics</option>
            {topics.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <p className={styles.count} role="status">{articles.length} {articles.length === 1 ? "article" : "articles"} found</p>
      {articles.length ? (
        <ul className={styles.results}>
          {articles.map((article) => (
            <li key={article.slug}>
              <Link href={`/blog/${article.slug}`} prefetch={false}>
                <span>{article.title}</span>
                <small>{article.topic}</small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No articles match. <button type="button" onClick={() => { setSearch(""); setTopic(""); }}>Clear filters</button></p>
      )}
    </section>
  );
}
