const API_KEY = "JQObggoFlrFL17FCsDFFXdGKcYNVlZsrm1siK0zV";
const BASE_URL = "https://api.watchmode.com/v1";


async function apiCall(url, options = {}) {
  try {
    const response = await fetch(url, options);
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API call failed:', error);
    throw error;
  }
}

// DOM Elements
const searchMovie1 = document.getElementById('search-movie1');
const searchMovie2 = document.getElementById('search-movie2');
const suggestions1 = document.getElementById('suggestions1');
const suggestions2 = document.getElementById('suggestions2');
const movie1Card = document.getElementById('movie1-card');
const movie2Card = document.getElementById('movie2-card');
const comparisonSection = document.getElementById('comparison-section');
const loadingOverlay = document.getElementById('loading-overlay');

// State
let selectedMovie1 = null;
let selectedMovie2 = null;
let searchTimeout1 = null;
let searchTimeout2 = null;
let isComparing = false;

// Initialize page
function initPage() {
    setupEventListeners();
    setupMobileNavigation();
}

// Setup mobile navigation
function setupMobileNavigation() {
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    
    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            navLinks.classList.toggle('mobile-open');
            menuToggle.classList.toggle('active');
        });
        
        // Close menu when clicking on a link
        navLinks.addEventListener('click', (e) => {
            if (e.target.tagName === 'A') {
                navLinks.classList.remove('mobile-open');
                menuToggle.classList.remove('active');
            }
        });
    }
}

// Setup event listeners
function setupEventListeners() {
    searchMovie1.addEventListener('input', () => handleSearch(searchMovie1.value, 1));
    searchMovie2.addEventListener('input', () => handleSearch(searchMovie2.value, 2));
    
    // Handle Enter key for search
    searchMovie1.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch(searchMovie1.value, 1);
        }
    });
    
    searchMovie2.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch(searchMovie2.value, 2);
        }
    });
    
    // Clear suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-box')) {
            suggestions1.innerHTML = '';
            suggestions2.innerHTML = '';
            suggestions1.classList.remove('show');
            suggestions2.classList.remove('show');
        }
    });
    
    // Keyboard navigation for suggestions
    setupKeyboardNavigation();
}



// Show/Hide loading overlay
function showLoading(message = 'Loading...') {
    if (loadingOverlay) {
        const loadingText = loadingOverlay.querySelector('.loading-text');
        if (loadingText) loadingText.textContent = message;
        loadingOverlay.style.display = 'flex';
    }
}

function hideLoading() {
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

// Setup keyboard navigation for suggestions
function setupKeyboardNavigation() {
    [searchMovie1, searchMovie2].forEach((input, index) => {
        const movieNumber = index + 1;
        const suggestions = movieNumber === 1 ? suggestions1 : suggestions2;
        
        input.addEventListener('keydown', (e) => {
            const suggestionItems = suggestions.querySelectorAll('.suggestion-item');
            if (suggestionItems.length === 0) return;
            
            let currentIndex = Array.from(suggestionItems).findIndex(item => 
                item.classList.contains('selected')
            );
            
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                currentIndex = currentIndex < suggestionItems.length - 1 ? currentIndex + 1 : 0;
                updateSelection(suggestionItems, currentIndex);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                currentIndex = currentIndex > 0 ? currentIndex - 1 : suggestionItems.length - 1;
                updateSelection(suggestionItems, currentIndex);
            } else if (e.key === 'Enter' && currentIndex >= 0) {
                e.preventDefault();
                suggestionItems[currentIndex].click();
            }
        });
    });
}

function updateSelection(items, selectedIndex) {
    items.forEach((item, index) => {
        item.classList.toggle('selected', index === selectedIndex);
    });
}

// Handle movie search with debouncing
function handleSearch(query, movieNumber) {
    const timeout = movieNumber === 1 ? searchTimeout1 : searchTimeout2;
    const suggestions = movieNumber === 1 ? suggestions1 : suggestions2;
    
    if (timeout) clearTimeout(timeout);
    
    if (query.length < 2) {
        suggestions.innerHTML = '';
        return;
    }
    
    // Show loading state
    suggestions.innerHTML = '<div class="suggestion-loading">🔍 Searching...</div>';
    
    const newTimeout = setTimeout(() => {
        searchMovies(query, movieNumber);
    }, 300);
    
    if (movieNumber === 1) {
        searchTimeout1 = newTimeout;
    } else {
        searchTimeout2 = newTimeout;
    }
}

// Enhanced search for movies with comprehensive error handling and fallback strategies
async function searchMovies(query, movieNumber) {
    const suggestions = movieNumber === 1 ? suggestions1 : suggestions2;
    
    try {
        // Show loading state
        suggestions.innerHTML = '<div class="suggestion-loading">🔍 Searching movies...</div>';
        
        // Primary search attempt with autocomplete-search endpoint
        let searchData;
        const searchUrl = `${BASE_URL}/autocomplete-search/?apiKey=${API_KEY}&search_value=${encodeURIComponent(query)}&search_type=movie`;
        
        let searchResponse;
        try {
            const data = await apiCall(searchUrl);
            searchData = data;
        } catch (fetchError) {
            if (fetchError.message.includes('timeout')) {
                throw new Error('Search request timed out. Please try again.');
            }
            throw new Error(`Network error: ${fetchError.message}`);
        }
        
        if (!searchData || !searchData.results || searchData.results.length === 0) {
            // Try title search endpoint first
            try {
                const titleSearchUrl = `${BASE_URL}/title/find-by-name/?apiKey=${API_KEY}&name=${encodeURIComponent(query)}`;
                const titleData = await apiCall(titleSearchUrl);
                
                if (titleData && (titleData.title_results || titleData.results)) {
                    const results = titleData.title_results || titleData.results || [];
                    if (results.length > 0) {
                        searchData = {
                            results: results.slice(0, 6).map(movie => ({
                                id: movie.id,
                                name: movie.name || movie.title,
                                image_url: movie.image_url || movie.poster,
                                year: movie.year,
                                type: 'movie'
                            }))
                        };
                    }
                }
            } catch (titleError) {
                // Silently handle title search errors
            }
            
            // If title search failed, try list-titles with manual filtering
            if (!searchData) {
                const fallbackUrl = `${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=200`;
                const fallbackData = await apiCall(fallbackUrl);
                
                if (!fallbackData.titles || fallbackData.titles.length === 0) {
                    throw new Error('No movies available in fallback search');
                }
                
                // Enhanced filtering with fuzzy matching
                const queryLower = query.toLowerCase().trim();
                const queryWords = queryLower.split(/\s+/);
                
                const matchingTitles = fallbackData.titles.filter(movie => {
                    if (!movie.title) return false;
                    
                    const titleLower = movie.title.toLowerCase();
                    
                    if (titleLower.includes(queryLower)) return true;

                    const titleWords = titleLower.split(/\s+/);
                    const matchCount = queryWords.filter(qWord => 
                        titleWords.some(tWord => tWord.includes(qWord) || qWord.includes(tWord))
                    ).length;
                    
                    return matchCount >= Math.ceil(queryWords.length * 0.5);
                }).sort((a, b) => {

                    const aExact = a.title.toLowerCase().includes(queryLower);
                    const bExact = b.title.toLowerCase().includes(queryLower);
                    if (aExact && !bExact) return -1;
                    if (!aExact && bExact) return 1;
                    return 0;
                });
                
                if (matchingTitles.length === 0) {
                    suggestions.innerHTML = '<div class="no-results">😔 No movies found matching your search. Try different keywords or check spelling.</div>';
                    return;
                }
                
                searchData = {
                    results: matchingTitles.slice(0, 6).map(movie => ({
                        id: movie.id,
                        name: movie.title,
                        image_url: movie.poster,
                        year: movie.year,
                        type: 'movie'
                    }))
                };
            }
        }
        
        if (!searchData || !searchData.results || searchData.results.length === 0) {
            suggestions.innerHTML = '<div class="no-results">😔 No movies found. Try different search terms, check spelling, or try again later.</div>';
            return;
        }
        
        await displaySuggestionsWithEnhancedHandling(searchData.results.slice(0, 6), movieNumber);
        
    } catch (error) {
        // Enhanced error handling with specific error types
        let errorMessage = 'Search failed';
        let retryAvailable = true;
        
        if (error.message.includes('timeout')) {
            errorMessage = 'Search timed out';
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
            errorMessage = 'Network connection issue';
        } else if (error.message.includes('API')) {
            errorMessage = 'API service temporarily unavailable';
        } else {
            errorMessage = error.message;
        }
        
        // Enhanced error message with retry option and troubleshooting tips
        suggestions.innerHTML = `
            <div class="search-error">
                <div class="error-icon">⚠️</div>
                <div class="error-content">
                    <strong>${errorMessage}</strong>
                    <div class="error-tips">
                        <p>Try these solutions:</p>
                        <ul>
                            <li>Check your internet connection</li>
                            <li>Try different search terms</li>
                            <li>Wait a moment and try again</li>
                        </ul>
                    </div>
                    ${retryAvailable ? `
                        <button onclick="searchMovies('${query.replace(/'/g, "\\'").replace(/"/g, '\\"')}', ${movieNumber})" 
                                class="retry-btn" 
                                style="display: block; margin: 15px auto 5px; padding: 10px 20px; background: var(--primary-color); color: var(--bg-primary); border: none; border-radius: 20px; cursor: pointer; font-weight: 600; transition: all 0.3s ease;">
                            🔄 Try Again
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }
}

// Display movie suggestions
async function displaySuggestions(movies, movieNumber) {
    const suggestions = movieNumber === 1 ? suggestions1 : suggestions2;
    
    try {
        suggestions.classList.add('show');
        
        const suggestionItems = await Promise.all(
            movies.map(async (movie, index) => {
                const movieName = movie.name || movie.title || 'Unknown Movie';
                
                try {
                    const details = await apiCall(`${BASE_URL}/title/${movie.id}/details/?apiKey=${API_KEY}`);
                    
                    const enhancedMovie = {
                        id: details.id || movie.id,
                        title: details.title || movieName,
                        year: details.year || movie.year || 'Unknown',
                        poster: details.poster || details.posterMedium || movie.image_url || '/placeholder-image.jpg',
                        user_rating: details.user_rating || null,
                        genre_names: details.genre_names || [],
                        plot_overview: details.plot_overview || 'No plot summary available',
                        runtime_minutes: details.runtime_minutes || null
                    };
                    
                    return `
                        <div class="suggestion-item" onclick="selectMovie(${JSON.stringify(enhancedMovie).replace(/"/g, '&quot;')}, ${movieNumber})" data-index="${index}">
                            <img src="${enhancedMovie.poster}" 
                                 alt="${enhancedMovie.title}" 
                                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'" 
                                 loading="lazy" />
                            <div class="placeholder-image" style="display: none;">🎬</div>
                            <div class="suggestion-info">
                                <div class="suggestion-title">${enhancedMovie.title}</div>
                                <div class="suggestion-meta">
                                    <span class="year">${enhancedMovie.year}</span>
                                    ${enhancedMovie.user_rating ? `<span class="rating">⭐ ${enhancedMovie.user_rating}</span>` : ''}
                                    ${enhancedMovie.genre_names && enhancedMovie.genre_names.length > 0 ? 
                                        `<span class="genres">${enhancedMovie.genre_names.slice(0, 2).join(', ')}</span>` : 
                                        '<span class="genres">Genre not available</span>'
                                    }
                                </div>
                            </div>
                        </div>
                    `;
                } catch (error) {
                    const fallbackMovie = {
                        id: movie.id,
                        title: movieName,
                        year: movie.year || 'Unknown',
                        poster: movie.image_url || '/placeholder-image.jpg',
                        user_rating: null,
                        genre_names: []
                    };
                    
                    return `
                        <div class="suggestion-item" onclick="selectMovie(${JSON.stringify(fallbackMovie).replace(/"/g, '&quot;')}, ${movieNumber})" data-index="${index}">
                            <div class="placeholder-image">🎬</div>
                            <div class="suggestion-info">
                                <div class="suggestion-title">${movieName}</div>
                                <div class="suggestion-meta">
                                    <span class="year">${movie.year || 'Unknown'}</span>
                                    <span style="color: #ff6b6b;">• Error loading details</span>
                                </div>
                            </div>
                        </div>
                    `;
                }
            })
        );
        
        const validSuggestions = suggestionItems.filter(item => item && item.trim() !== '');
        
        if (validSuggestions.length === 0) {
            suggestions.innerHTML = '<div class="search-error">⚠️ Unable to process movie suggestions</div>';
            return;
        }
        
        suggestions.innerHTML = validSuggestions.join('');
        
    } catch (error) {
        suggestions.innerHTML = '<div class="search-error">⚠️ Error loading suggestions. Please try again.</div>';
        suggestions.classList.add('show');
    }
}

// Select a movie for comparison
async function selectMovie(movie, movieNumber) {
    const searchInput = movieNumber === 1 ? searchMovie1 : searchMovie2;
    const suggestions = movieNumber === 1 ? suggestions1 : suggestions2;
    const card = movieNumber === 1 ? movie1Card : movie2Card;
    
    suggestions.classList.remove('show');
    setTimeout(() => {
        suggestions.innerHTML = '';
    }, 300);
    
    searchInput.value = movie.title;
    
    // Show loading for movie details
    showLoading(`Loading ${movie.title} details...`);
    
    let fullMovie = movie;
    if (!movie.plot_overview || movie.plot_overview === 'Details not available') {
        try {
            const detailedMovie = await apiCall(`${BASE_URL}/title/${movie.id}/details/?apiKey=${API_KEY}`);
            fullMovie = {
                ...movie,
                ...detailedMovie,
                poster: detailedMovie.poster || detailedMovie.posterMedium || movie.poster
            };
        } catch (error) {
            console.error('Error fetching detailed movie info:', error);
        }
    }
    
    if (movieNumber === 1) {
        selectedMovie1 = fullMovie;
    } else {
        selectedMovie2 = fullMovie;
    }
    
    displayMovieCard(fullMovie, card, movieNumber);
    
    hideLoading();
    
    showNotification(`${fullMovie.title} selected for comparison!`, 'success');
}

// Display movie in comparison card
function displayMovieCard(movie, card, movieNumber) {
    card.className = 'movie-comparison-card';
    card.innerHTML = `
        <button class="clear-btn" onclick="clearMovie(${movieNumber})">&times;</button>
        <h2>${movie.title}</h2>
        <div class="movie-poster">
            <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" 
                 alt="${movie.title}" onerror="this.src='/placeholder-image.jpg'" />
        </div>
        <div class="movie-details">
            <div class="detail-row">
                <div class="detail-label">Year:</div>
                <div class="detail-value">${movie.year || 'Unknown'}</div>
            </div>
            <div class="detail-row">
                <div class="detail-label">Rating:</div>
                <div class="detail-value">
                    <div class="rating-comparison">
                        <span>⭐ ${movie.user_rating || 'N/A'}</span>
                        <div class="rating-bar">
                            <div class="rating-fill" style="width: ${(movie.user_rating || 0) * 10}%"></div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="detail-row">
                <div class="detail-label">Runtime:</div>
                <div class="detail-value">${movie.runtime_minutes ? `${movie.runtime_minutes} min` : 'Unknown'}</div>
            </div>
            <div class="detail-row">
                <div class="detail-label">Genres:</div>
                <div class="detail-value">${movie.genre_names ? movie.genre_names.slice(0, 3).join(', ') : 'Unknown'}</div>
            </div>
            <div class="detail-row">
                <div class="detail-label">Language:</div>
                <div class="detail-value">${movie.original_language || 'Unknown'}</div>
            </div>
            <div class="detail-row">
                <div class="detail-label">Critic Score:</div>
                <div class="detail-value">${movie.critic_score || 'N/A'}</div>
            </div>
        </div>
    `;
}

// Clear selected movie
function clearMovie(movieNumber) {
    const searchInput = movieNumber === 1 ? searchMovie1 : searchMovie2;
    const card = movieNumber === 1 ? movie1Card : movie2Card;
    
    searchInput.value = '';
    
    if (movieNumber === 1) {
        selectedMovie1 = null;
    } else {
        selectedMovie2 = null;
    }
    
    card.className = 'movie-comparison-card empty';
    card.innerHTML = `
        <h3>Select ${movieNumber === 1 ? 'first' : 'second'} movie to compare</h3>
        <p>Use the search box above to find a movie</p>
    `;

    document.querySelectorAll('.winner-badge').forEach(badge => badge.remove());
}

function compareMovies() {
    if (!selectedMovie1 || !selectedMovie2) {
        showNotification('Please select two movies to compare first!', 'warning');
        return;
    }
    
    isComparing = true;
    comparisonSection.classList.add('comparing');

    document.querySelectorAll('.winner-badge').forEach(badge => badge.remove());
    
    const score1 = calculateMovieScore(selectedMovie1);
    const score2 = calculateMovieScore(selectedMovie2);
    
    let winner = null;
    const scoreDifference = Math.abs(score1 - score2);
    
    if (scoreDifference < 2) {
        // It's essentially a tie
        showNotification(`It's a close match! Both movies are equally great! (${score1.toFixed(1)} vs ${score2.toFixed(1)})`, 'info');
    } else if (score1 > score2) {
        winner = 1;
        showNotification(`🏆 ${selectedMovie1.title} wins with ${score1.toFixed(1)} points!`, 'success');
    } else {
        winner = 2;
        showNotification(`🏆 ${selectedMovie2.title} wins with ${score2.toFixed(1)} points!`, 'success');
    }
    
    if (winner) {
        const winnerCard = winner === 1 ? movie1Card : movie2Card;
        const badge = document.createElement('div');
        badge.className = 'winner-badge';
        badge.textContent = '🏆 WINNER';
        winnerCard.appendChild(badge);
    }
    

    setTimeout(() => {
        showComparisonDetails(selectedMovie1, selectedMovie2, score1, score2);
        comparisonSection.classList.remove('comparing');
        isComparing = false;
    }, 1000);
}

function calculateMovieScore(movie) {
    let score = 0;
    let totalWeight = 0;
    
    // User Rating weight (35%)
    if (movie.user_rating && movie.user_rating > 0) {
        const ratingScore = (movie.user_rating / 10) * 35;
        score += ratingScore;
        totalWeight += 35;
    }
    
    // Critic Score weight (25%)
    if (movie.critic_score && movie.critic_score > 0) {
        const criticScore = (movie.critic_score / 100) * 25;
        score += criticScore;
        totalWeight += 25;
    }
    
    // Popularity weight (20%)
    if (movie.popularity_percentile && movie.popularity_percentile > 0) {
        const popularityScore = (movie.popularity_percentile / 100) * 20;
        score += popularityScore;
        totalWeight += 20;
    }
    
    // Recent release bonus (10%)
    if (movie.year) {
        const currentYear = new Date().getFullYear();
        const age = currentYear - movie.year;
        let recencyScore = 0;
        
        if (age <= 2) {
            recencyScore = 10; 
        } else if (age <= 5) {
            recencyScore = 7; 
        } else if (age <= 10) {
            recencyScore = 4; 
        } else {
            recencyScore = 1; 
        }
        
        score += recencyScore;
        totalWeight += 10;
    }
    
    if (movie.runtime_minutes && movie.runtime_minutes > 0) {
        let runtimeScore = 0;
        if (movie.runtime_minutes >= 90 && movie.runtime_minutes <= 150) {
            runtimeScore = 5;
        } else if (movie.runtime_minutes >= 60 && movie.runtime_minutes < 90) {
            runtimeScore = 3;
        } else if (movie.runtime_minutes > 150 && movie.runtime_minutes <= 180) {
            runtimeScore = 3;
        } else {
            runtimeScore = 1;
        }
        
        score += runtimeScore;
        totalWeight += 5;
    }
    
    if (movie.genre_names && movie.genre_names.length > 0) {
        const genreScore = Math.min(movie.genre_names.length * 1.5, 5);
        score += genreScore;
        totalWeight += 5;
    }
    
    const normalizedScore = totalWeight > 0 ? (score / totalWeight) * 100 : 50;
    
    return normalizedScore;
}

// Show detailed comparison
function showComparisonDetails(movie1, movie2, score1, score2) {
    const comparison = `
        <div style="margin-top: 20px; padding: 20px; background: rgba(0, 224, 255, 0.1); border-radius: 15px; border: 1px solid rgba(0, 224, 255, 0.3);">
            <h3 style="text-align: center; color: #00e0ff; margin-bottom: 20px;">📊 Detailed Comparison</h3>
            <div style="display: grid; grid-template-columns: 1fr auto 1fr; gap: 20px; align-items: center;">
                <div style="text-align: center;">
                    <h4>${movie1.title}</h4>
                    <div style="font-size: 2rem; color: #00e0ff;">${score1.toFixed(1)}</div>
                    <div style="font-size: 0.9rem; color: #888;">Overall Score</div>
                </div>
                <div style="text-align: center; color: #00e0ff; font-size: 2rem;">VS</div>
                <div style="text-align: center;">
                    <h4>${movie2.title}</h4>
                    <div style="font-size: 2rem; color: #00e0ff;">${score2.toFixed(1)}</div>
                    <div style="font-size: 0.9rem; color: #888;">Overall Score</div>
                </div>
            </div>
        </div>
    `;
    
    // Add comparison details below the cards
    let detailsContainer = document.getElementById('comparison-details');
    if (!detailsContainer) {
        detailsContainer = document.createElement('div');
        detailsContainer.id = 'comparison-details';
        document.querySelector('.comparison-section').parentNode.appendChild(detailsContainer);
    }
    
    detailsContainer.innerHTML = comparison;
}

// Clear all comparisons
function clearComparison() {
    clearMovie(1);
    clearMovie(2);
    
    const detailsContainer = document.getElementById('comparison-details');
    if (detailsContainer) {
        detailsContainer.remove();
    }
    
    showNotification('Comparison cleared', 'info');
}

// Random movie comparison
async function randomComparison() {
    showLoading('Finding movies for comparison...');
    
    try {
        const data = await apiCall(`${BASE_URL}/list-titles/?apiKey=${API_KEY}&types=movie&limit=50&sort_by=popularity_desc`);
        
        if (!data.titles || data.titles.length < 2) {
            throw new Error('Not enough movies available for comparison');
        }
        
        const shuffled = data.titles.sort(() => 0.5 - Math.random());
        const randomMovies = shuffled.slice(0, 2);
        
        const [movie1, movie2] = await Promise.all([
            apiCall(`${BASE_URL}/title/${randomMovies[0].id}/details/?apiKey=${API_KEY}`),
            apiCall(`${BASE_URL}/title/${randomMovies[1].id}/details/?apiKey=${API_KEY}`)
        ]);
        
        clearComparison();
        
        selectMovie(movie1, 1);
        selectMovie(movie2, 2);
        
        searchMovie1.value = movie1.title;
        searchMovie2.value = movie2.title;
        
        hideLoading();
        showNotification(`Random battle: ${movie1.title} vs ${movie2.title}!`, 'success');
        
        setTimeout(() => {
            compareMovies();
        }, 1500);
        
    } catch (error) {
        hideLoading();
        showNotification(`Failed to load random movies: ${error.message}`, 'error');
    }
}

// Notification system
function showNotification(message, type = 'info') {
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    const hideDelay = type === 'error' ? 5000 : 3000;
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, hideDelay);
}

window.addEventListener('DOMContentLoaded', initPage);